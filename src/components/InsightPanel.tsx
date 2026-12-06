import { Lightbulb, ArrowUpRight, AlertCircle } from 'lucide-react';
import type { FixableProblem } from '../types/dashboard';
import { ratingBadgeClass, sentimentBadgeClass } from '../types/dashboard';

interface InsightPanelProps {
  problems: FixableProblem[];
  onSelectStore: (placeId: string) => void;
}

export function InsightPanel({ problems, onSelectStore }: InsightPanelProps) {
  if (!problems.length) return null;

  return (
    <section id="insights" className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600">
            <Lightbulb className="h-4 w-4" />
            <span>Actionable Insight Panel</span>
          </div>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            3 Biggest Fixable Problems &amp; Hardest-Hit Stores
          </h2>
        </div>
        <p className="text-xs text-slate-500">
          Ranked by negative review mentions across the chain. Click any store to inspect reviews.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {problems.map((problem) => (
          <div
            key={problem.theme}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-xs font-bold text-white">
                    #{problem.rank}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{problem.theme}</h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${sentimentBadgeClass(problem.sentiment_score)}`}
                  title="Theme sentiment score (-100 = all negative, +100 = all positive)"
                >
                  Score {problem.sentiment_score > 0 ? `+${problem.sentiment_score}` : problem.sentiment_score}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                <div>
                  <div className="text-base font-bold text-rose-600">
                    {problem.negative_count.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">Complaints</div>
                </div>
                <div>
                  <div className="text-base font-bold text-slate-900">
                    {problem.complaint_share_pct}%
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">of Neg. Reviews</div>
                </div>
                <div>
                  <div className="text-base font-bold text-slate-900">
                    {problem.stores_affected}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">Stores Hit</div>
                </div>
              </div>

              <div className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950">
                <span className="font-semibold text-amber-900">Recommended fix: </span>
                {problem.recommended_action}
              </div>

              <div className="mt-4">
                <div className="mb-2 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <AlertCircle className="h-3.5 w-3.5 text-rose-500" />
                  <span>Stores Hit Hardest</span>
                </div>
                <ul className="divide-y divide-slate-100">
                  {problem.hardest_hit_stores.map((st) => (
                    <li key={st.place_id} className="py-2 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => onSelectStore(st.place_id)}
                        className="group w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 truncate text-xs font-semibold text-slate-900 group-hover:text-rose-600">
                              <span className="truncate">{st.name}</span>
                              <ArrowUpRight className="h-3 w-3 shrink-0 opacity-0 transition group-hover:opacity-100" />
                            </div>
                            <div className="truncate text-[11px] text-slate-500">
                              {st.city}, {st.state}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                              {st.complaint_count}×
                            </span>
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${ratingBadgeClass(st.rating)}`}
                            >
                              {st.rating?.toFixed(1) ?? '—'}★
                            </span>
                          </div>
                        </div>
                        {st.sample_quote && (
                          <p className="mt-1 line-clamp-2 text-[11px] italic text-slate-500">
                            “{st.sample_quote}”
                          </p>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
