export type Sentiment = 'positive' | 'neutral' | 'negative';

export interface ThemeSentimentEntry {
  theme: string;
  sentiment: Sentiment;
}

export interface StoreThemeScore {
  theme: string;
  mentions: number;
  negative: number;
  neutral: number;
  positive: number;
  sentiment_score: number | null; // -100 to +100
}

export interface RatingTrendPoint {
  month: string;
  label: string;
  avg_rating: number;
  count: number;
}

export interface StoreReviewItem {
  review_id: string;
  stars: number;
  text: string;
  published_at: string | null;
  sentiment: Sentiment;
  theme_sentiments: ThemeSentimentEntry[];
  reason: string | null;
}

export interface TopComplaintTag {
  theme: string;
  negative: number;
  sentiment_score: number | null;
}

export interface StoreRecord {
  place_id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  total_reviews: number;
  maps_url: string | null;
  pulled_reviews: number;
  text_reviews: number;
  negative_reviews: number;
  recent_90d_avg: number | null;
  trend_delta: number | null;
  theme_scores: StoreThemeScore[];
  top_complaints: TopComplaintTag[];
  rating_trend: RatingTrendPoint[];
  recent_reviews: StoreReviewItem[];
}

export interface RankStoreRow {
  place_id: string;
  name: string;
  city: string;
  state: string;
  rating: number;
  total_reviews: number;
  pulled_reviews: number;
  trend_delta: number | null;
  top_complaints: TopComplaintTag[];
}

export interface ChainThemeMetric {
  theme: string;
  mentions: number;
  negative_count: number;
  neutral_count: number;
  positive_count: number;
  complaint_share_pct: number;
  sentiment_score: number;
  stores_affected: number;
  sub4_stores_affected: number;
}

export interface HardestHitStore {
  place_id: string;
  name: string;
  city: string;
  state: string;
  rating: number | null;
  total_reviews: number;
  complaint_count: number;
  mentions: number;
  theme_sentiment_score: number;
  sample_quote: string | null;
}

export interface FixableProblem {
  rank: number;
  theme: string;
  negative_count: number;
  mentions: number;
  complaint_share_pct: number;
  sentiment_score: number;
  stores_affected: number;
  sub4_stores_affected: number;
  recommended_action: string;
  hardest_hit_stores: HardestHitStore[];
}

export interface GeoSummary {
  state: string;
  city?: string;
  store_count: number;
  avg_rating: number | null;
  stores_under_4: number;
  pct_under_4: number;
  total_reviews: number;
  top_complaint: string | null;
}

export interface DashboardMeta {
  brand: string;
  data_as_of: string;
  pulled_at: string;
  total_stores: number;
  rated_stores: number;
  stores_with_pulled_reviews: number;
  total_google_reviews: number;
  pulled_reviews: number;
  text_reviews_analyzed: number;
  negative_text_reviews: number;
  chain_avg_rating: number | null;
  median_rating: number | null;
  stores_under_4: number;
  pct_under_4: number;
  states_count: number;
  cities_count: number;
  min_rank_reviews: number;
  analysis_method: string;
}

export interface ThemeShiftMetric {
  theme: string;
  count_90d: number;
  share_90d_pct: number;
  share_prior_pct: number;
  delta_pp: number;
}

export interface StateMomentumRow {
  state: string;
  stores: number;
  reviews_90d: number;
  avg_90d: number;
  lifetime_avg: number;
  delta: number;
  neg_pct: number;
}

export interface WatchlistStore {
  place_id: string;
  name: string;
  city: string;
  state: string;
  lifetime_rating: number;
  total_reviews: number;
  reviews_90d: number;
  avg_90d: number;
  delta: number;
  neg_90d: number;
  is_flagship: boolean;
  top_complaint: string | null;
  sample_quote: string | null;
}

export interface EarlyWarning90d {
  window_start: string;
  window_end: string;
  reviews_90d: number;
  five_star_avg_words: number;
  neg_avg_words: number;
  short_five_pct: number;
  slipping_total: number;
  slipping_flagships_count: number;
  theme_shifts: ThemeShiftMetric[];
  state_momentum: StateMomentumRow[];
  watchlist: WatchlistStore[];
}

export interface DashboardData {
  meta: DashboardMeta;
  themes_list: string[];
  chain_themes: ChainThemeMetric[];
  top_3_fixable_problems: FixableProblem[];
  early_warning_90d?: EarlyWarning90d;
  top10_stores: RankStoreRow[];
  bottom10_stores: RankStoreRow[];
  states: GeoSummary[];
  cities: GeoSummary[];
  stores: StoreRecord[];
}

export type RatingFilter = 'all' | '4.3+' | '4.0-4.29' | '3.5-3.99' | '<3.5' | '<4.0';

export function ratingColor(rating: number | null): string {
  if (rating === null) return '#94a3b8';
  if (rating >= 4.3) return '#059669'; // emerald-600
  if (rating >= 4.0) return '#0d9488'; // teal-600
  if (rating >= 3.5) return '#d97706'; // amber-600
  return '#e11d48'; // rose-600
}

export function ratingBadgeClass(rating: number | null): string {
  if (rating === null) return 'bg-slate-100 text-slate-600 border-slate-200';
  if (rating >= 4.3) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (rating >= 4.0) return 'bg-teal-50 text-teal-700 border-teal-200';
  if (rating >= 3.5) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export function sentimentBadgeClass(score: number | null): string {
  if (score === null) return 'bg-slate-100 text-slate-500';
  if (score >= 25) return 'bg-emerald-50 text-emerald-700';
  if (score >= -15) return 'bg-amber-50 text-amber-700';
  return 'bg-rose-50 text-rose-700';
}
