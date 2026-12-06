import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from 'recharts';
import { BarChart3, ExternalLink } from 'lucide-react';
import type { StoreRecord } from '../types/dashboard';

interface ThemeChartProps {
  stores: StoreRecord[];
  themesList: string[];
  onSelectStore: (placeId: string) => void;
}

export function ThemeChart({ stores, themesList, onSelectStore }: ThemeChartProps) {
  const [selectedStoreId, setSelectedStoreId] = useState<string>('__chain__');
  const [metricMode, setMetricMode] = useState<'complaints' | 'sentiment'>('complaints');

  const storeOptions = useMemo(
    () =>
      [...stores]
        .filter((s) => s.text_reviews > 0)
        .sort((a, b) => b.negative_reviews - a.negative_reviews || a.name.localeCompare(b.name)),
    [stores]
  );

  const activeStore =
    selectedStoreId !== '__chain__'
      ? stores.find((s) => s.place_id === selectedStoreId) || null
      : null;

  const chartData = useMemo(() => {
    if (activeStore) {
      return activeStore.theme_scores
        .map((t) => ({
          theme: t.theme,
          negative: t.negative,
          positive: t.positive,
          neutral: t.neutral,
          mentions: t.mentions,
          sentiment_score: t.sentiment_score ?? 0,
        }))
        .sort((a, b) =>
          metricMode === 'complaints'
            ? b.negative - a.negative
            : a.sentiment_score - b.sentiment_score
        );
    }

    const acc = new Map<
      string,
      { theme: string; negative: number; positive: number; neutral: number; mentions: number }
    >();
    for (const t of themesList) {
      acc.set(t, { theme: t, negative: 0, positive: 0, neutral: 0, mentions: 0 });
    }
    for (const s of stores) {
      for (const ts of s.theme_scores) {
        const entry = acc.get(ts.theme);
        if (!entry) continue;
        entry.negative += ts.negative;
        entry.positive += ts.positive;
        entry.neutral += ts.neutral;
        entry.mentions += ts.mentions;
      }
    }

    return Array.from(acc.values())
      .map((e) => ({
        ...e,
        sentiment_score:
          e.mentions > 0 ? Math.round(((e.positive - e.negative) / e.mentions) * 100) : 0,
      }))
      .sort((a, b) =>
        metricMode === 'complaints'
          ? b.negative - a.negative
          : a.sentiment_score - b.sentiment_score
      );
  }, [activeStore, stores, themesList, metricMode]);

  return (
    <section id="themes" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600">
            <BarChart3 className="h-4 w-4" />
            <span>Theme Analysis</span>
          </div>
          <h2 className="mt-0.5 text-lg font-bold text-slate-900">
            {activeStore
              ? `${activeStore.name} — Theme Breakdown`
              : 'Top Complaints & Theme Sentiment (Filtered Scope)'}
          </h2>
          <p className="text-xs text-slate-500">
            Compare complaint volume or net sentiment score (-100 to +100) chain-wide or for any individual store.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMetricMode('complaints')}
              className={`rounded-lg px-2.5 py-1.5 transition ${
                metricMode === 'complaints'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Complaints
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('sentiment')}
              className={`rounded-lg px-2.5 py-1.5 transition ${
                metricMode === 'sentiment'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sentiment Score
            </button>
          </div>

          <select
            aria-label="Inspect chain-wide or single store themes"
            value={activeStore ? activeStore.place_id : '__chain__'}
            onChange={(e) => setSelectedStoreId(e.target.value)}
            className="max-w-[240px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:bg-white focus:outline-none"
          >
            <option value="__chain__">All Filtered Stores ({stores.length})</option>
            {storeOptions.map((st) => (
              <option key={st.place_id} value={st.place_id}>
                {st.name} ({st.city}) — {st.rating?.toFixed(1) ?? '—'}★
              </option>
            ))}
          </select>

          {activeStore && (
            <button
              type="button"
              onClick={() => onSelectStore(activeStore.place_id)}
              className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
            >
              <span>Store Page</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 h-[320px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
            {metricMode === 'complaints' ? (
              <XAxis type="number" tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
            ) : (
              <XAxis
                type="number"
                domain={[-100, 100]}
                tick={{ fontSize: 12, fill: '#64748b' }}
              />
            )}
            <YAxis
              type="category"
              dataKey="theme"
              width={138}
              tick={{ fontSize: 12, fill: '#1e293b', fontWeight: 500 }}
            />
            {metricMode === 'sentiment' && <ReferenceLine x={0} stroke="#94a3b8" />}
            <Tooltip
              cursor={{ fill: '#f8fafc' }}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                fontSize: '12px',
                boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.1)',
              }}
              formatter={(value: number, _name, props) => {
                const p = props.payload;
                if (metricMode === 'complaints') {
                  return [
                    `${value} complaints (${p.positive} pos / ${p.neutral} neu / ${p.negative} neg · score ${p.sentiment_score})`,
                    'Complaints',
                  ];
                }
                return [
                  `${value > 0 ? `+${value}` : value} (${p.positive} pos / ${p.negative} neg of ${p.mentions} mentions)`,
                  'Sentiment Score',
                ];
              }}
            />
            <Bar
              dataKey={metricMode === 'complaints' ? 'negative' : 'sentiment_score'}
              radius={[0, 6, 6, 0]}
              barSize={24}
            >
              {chartData.map((entry) => {
                const fill =
                  metricMode === 'complaints'
                    ? '#e11d48'
                    : entry.sentiment_score >= 20
                      ? '#059669'
                      : entry.sentiment_score >= -15
                        ? '#d97706'
                        : '#e11d48';
                return <Cell key={entry.theme} fill={fill} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
