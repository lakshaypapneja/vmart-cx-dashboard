import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { THEMES } from './lib/utils.mjs';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'data');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');

fs.mkdirSync(PUBLIC_DATA_DIR, { recursive: true });

const THEME_RECOMMENDATIONS = {
  'Billing & Queues':
    'Add peak-hour mobile POS / express checkout lanes for small baskets (<5 items) and audit UPI/barcode scanner uptime at weekend surges.',
  'Staff Behaviour':
    'Run floor-level hospitality coaching, assign clear aisle ownership, and tie store-manager incentives to monthly Google review sentiment.',
  'Product Availability':
    'Tighten weekly size-curve replenishment (especially M/L/XL basics and kids wear) and clear stale seasonal racks faster at high-turn stores.',
  'Pricing & Value':
    'Ensure clear MRP/discount signage on promo racks, verify POS discount sync before sales, and highlight entry-price value staples near entrances.',
  'Cleanliness':
    'Enforce 2-hour floor & washroom checklists, fix non-working AC/ventilation units promptly, and schedule mid-day rack re-folding shifts.',
  'Trial Rooms':
    'Station a dedicated trial-room attendant during peak evenings/weekends to clear left-behind garments, repair latches/lights, and cap wait times.',
  'Parking':
    'Add clear entrance signage for nearest two-/four-wheeler parking, deploy peak-hour traffic marshals, and partner with adjacent lots where cramped.',
  'Returns & Refunds':
    'Standardize a fast, no-friction 7/15-day exchange SOP at the customer desk and train cashiers so customers are not bounced between counters.',
};

function round(n, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return null;
  const f = Math.pow(10, digits);
  return Math.round(n * f) / f;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function monthKey(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[m - 1]} ${String(y).slice(-2)}`;
}

function main() {
  const storesPath = path.join(DATA_DIR, 'stores.json');
  const reviewsPath = path.join(DATA_DIR, 'reviews.json');

  if (!fs.existsSync(storesPath) || !fs.existsSync(reviewsPath)) {
    console.error('Error: data/stores.json and data/reviews.json are required.');
    process.exit(1);
  }

  const stores = JSON.parse(fs.readFileSync(storesPath, 'utf8')).filter(
    (s) => (s.total_reviews || 0) > 0
  );
  const reviews = JSON.parse(fs.readFileSync(reviewsPath, 'utf8'));
  const storesLog = fs.existsSync(path.join(RAW_DIR, 'stores-log.json'))
    ? JSON.parse(fs.readFileSync(path.join(RAW_DIR, 'stores-log.json'), 'utf8'))
    : null;
  const reviewsLog = fs.existsSync(path.join(RAW_DIR, 'reviews-log.json'))
    ? JSON.parse(fs.readFileSync(path.join(RAW_DIR, 'reviews-log.json'), 'utf8'))
    : null;

  const reviewsByStore = new Map();
  for (const r of reviews) {
    if (!reviewsByStore.has(r.place_id)) reviewsByStore.set(r.place_id, []);
    reviewsByStore.get(r.place_id).push(r);
  }

  const nowMs = Date.now();
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;

  // Chain-wide theme accumulators
  const chainThemeAcc = new Map();
  for (const t of THEMES) {
    chainThemeAcc.set(t, {
      theme: t,
      mentions: 0,
      negative: 0,
      neutral: 0,
      positive: 0,
      stores_affected: new Set(),
      sub4_stores_affected: new Set(),
      store_breakdown: new Map(), // place_id -> { neg, pos, neu, mentions, sample_quote }
    });
  }

  let totalTextReviews = 0;
  let totalNegativeTextReviews = 0;

  const enrichedStores = stores.map((store) => {
    const storeReviews = (reviewsByStore.get(store.place_id) || []).sort((a, b) => {
      const da = a.published_at ? Date.parse(a.published_at) : 0;
      const db = b.published_at ? Date.parse(b.published_at) : 0;
      return db - da;
    });

    const themeMap = new Map();
    for (const t of THEMES) {
      themeMap.set(t, { theme: t, mentions: 0, negative: 0, neutral: 0, positive: 0 });
    }

    let textCount = 0;
    let negativeCount = 0;
    let recent90Sum = 0;
    let recent90Count = 0;
    const monthBuckets = new Map();

    for (const r of storeReviews) {
      const hasText = Boolean(r.has_text && r.text && r.text.trim().length >= 3);
      if (hasText) {
        textCount++;
        totalTextReviews++;
        if (r.sentiment === 'negative' || r.stars <= 2) {
          negativeCount++;
          totalNegativeTextReviews++;
        }
      } else if (r.stars <= 2) {
        negativeCount++;
      }

      if (r.published_at) {
        const ts = Date.parse(r.published_at);
        if (!Number.isNaN(ts)) {
          if (nowMs - ts <= ninetyDaysMs) {
            recent90Sum += r.stars;
            recent90Count++;
          }
          const mk = monthKey(r.published_at);
          if (mk) {
            if (!monthBuckets.has(mk)) monthBuckets.set(mk, { sum: 0, count: 0 });
            const b = monthBuckets.get(mk);
            b.sum += r.stars;
            b.count++;
          }
        }
      }

      const tsList = Array.isArray(r.theme_sentiments) ? r.theme_sentiments : [];
      for (const ts of tsList) {
        const stEntry = themeMap.get(ts.theme);
        const chEntry = chainThemeAcc.get(ts.theme);
        if (!stEntry || !chEntry) continue;

        stEntry.mentions++;
        chEntry.mentions++;

        if (!chEntry.store_breakdown.has(store.place_id)) {
          chEntry.store_breakdown.set(store.place_id, {
            negative: 0,
            neutral: 0,
            positive: 0,
            mentions: 0,
            sample_quote: null,
          });
        }
        const sb = chEntry.store_breakdown.get(store.place_id);
        sb.mentions++;

        if (ts.sentiment === 'negative') {
          stEntry.negative++;
          chEntry.negative++;
          sb.negative++;
          chEntry.stores_affected.add(store.place_id);
          if (typeof store.rating === 'number' && store.rating < 4.0) {
            chEntry.sub4_stores_affected.add(store.place_id);
          }
          if (!sb.sample_quote && (r.quote || r.text)) {
            sb.sample_quote = (r.quote || r.text).trim().slice(0, 150);
          }
        } else if (ts.sentiment === 'positive') {
          stEntry.positive++;
          chEntry.positive++;
          sb.positive++;
        } else {
          stEntry.neutral++;
          chEntry.neutral++;
          sb.neutral++;
        }
      }
    }

    const theme_scores = Array.from(themeMap.values()).map((entry) => ({
      ...entry,
      sentiment_score:
        entry.mentions > 0
          ? Math.round(((entry.positive - entry.negative) / entry.mentions) * 100)
          : null,
    }));

    const top_complaints = theme_scores
      .filter((t) => t.negative > 0)
      .sort((a, b) => b.negative - a.negative || (a.sentiment_score ?? 0) - (b.sentiment_score ?? 0))
      .slice(0, 3)
      .map((t) => ({
        theme: t.theme,
        negative: t.negative,
        sentiment_score: t.sentiment_score,
      }));

    // Build chronological rating trend (up to 12 most recent months with reviews)
    const rating_trend = Array.from(monthBuckets.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([ym, b]) => ({
        month: ym,
        label: formatMonthLabel(ym),
        avg_rating: round(b.sum / b.count, 2),
        count: b.count,
      }));

    const recent90Avg = recent90Count >= 3 ? round(recent90Sum / recent90Count, 2) : null;
    const trendDelta =
      recent90Avg !== null && typeof store.rating === 'number'
        ? round(recent90Avg - store.rating, 2)
        : null;

    // Keep up to 30 most recent reviews (prioritizing ones with text)
    const recent_reviews = storeReviews.slice(0, 30).map((r) => ({
      review_id: r.review_id,
      stars: r.stars,
      text: r.text || '',
      published_at: r.published_at || null,
      sentiment: r.sentiment || (r.stars >= 4 ? 'positive' : r.stars === 3 ? 'neutral' : 'negative'),
      theme_sentiments: Array.isArray(r.theme_sentiments) ? r.theme_sentiments : [],
      reason: r.reason || null,
    }));

    return {
      place_id: store.place_id,
      name: store.name,
      address: store.address || '',
      city: store.city || 'Unknown',
      state: store.state || 'Unknown',
      lat: store.lat,
      lng: store.lng,
      rating: store.rating,
      total_reviews: store.total_reviews || 0,
      maps_url: store.maps_url || null,
      pulled_reviews: storeReviews.length,
      text_reviews: textCount,
      negative_reviews: negativeCount,
      recent_90d_avg: recent90Avg,
      trend_delta: trendDelta,
      theme_scores,
      top_complaints,
      rating_trend,
      recent_reviews,
    };
  });

  const storeById = new Map(enrichedStores.map((s) => [s.place_id, s]));

  // Chain KPIs
  const ratedStores = enrichedStores.filter((s) => typeof s.rating === 'number');
  const ratings = ratedStores.map((s) => s.rating);
  const chainAvgRating = ratings.length
    ? round(ratings.reduce((a, b) => a + b, 0) / ratings.length, 2)
    : null;
  const medianRating = round(median(ratings), 2);
  const storesUnder4 = ratedStores.filter((s) => s.rating < 4.0).length;
  const pctUnder4 = ratedStores.length ? round((storesUnder4 / ratedStores.length) * 100, 1) : 0;

  // Top 10 & Bottom 10 stores (minimum 30 Google reviews so 1-review outliers don't distort rankings)
  const MIN_RANK_REVIEWS = 30;
  const rankEligible = ratedStores.filter((s) => s.total_reviews >= MIN_RANK_REVIEWS);
  const rankPool = rankEligible.length >= 20 ? rankEligible : ratedStores;

  const toRankRow = (s) => ({
    place_id: s.place_id,
    name: s.name,
    city: s.city,
    state: s.state,
    rating: s.rating,
    total_reviews: s.total_reviews,
    pulled_reviews: s.pulled_reviews,
    trend_delta: s.trend_delta,
    top_complaints: s.top_complaints,
  });

  const top10_stores = [...rankPool]
    .sort((a, b) => b.rating - a.rating || b.total_reviews - a.total_reviews)
    .slice(0, 10)
    .map(toRankRow);

  const bottom10_stores = [...rankPool]
    .sort((a, b) => a.rating - b.rating || b.total_reviews - a.total_reviews)
    .slice(0, 10)
    .map(toRankRow);

  // Chain-wide theme breakdown
  const chain_themes = Array.from(chainThemeAcc.values())
    .map((t) => ({
      theme: t.theme,
      mentions: t.mentions,
      negative_count: t.negative,
      neutral_count: t.neutral,
      positive_count: t.positive,
      complaint_share_pct:
        totalNegativeTextReviews > 0
          ? round((t.negative / totalNegativeTextReviews) * 100, 1)
          : 0,
      sentiment_score:
        t.mentions > 0 ? Math.round(((t.positive - t.negative) / t.mentions) * 100) : 0,
      stores_affected: t.stores_affected.size,
      sub4_stores_affected: t.sub4_stores_affected.size,
    }))
    .sort((a, b) => b.negative_count - a.negative_count);

  // Top 3 biggest fixable problems + stores they hit hardest
  const top_3_fixable_problems = chain_themes.slice(0, 3).map((ct, idx) => {
    const acc = chainThemeAcc.get(ct.theme);
    const hardest_hit_stores = Array.from(acc.store_breakdown.entries())
      .filter(([, sb]) => sb.negative > 0)
      .map(([placeId, sb]) => {
        const st = storeById.get(placeId);
        return {
          place_id: placeId,
          name: st.name,
          city: st.city,
          state: st.state,
          rating: st.rating,
          total_reviews: st.total_reviews,
          complaint_count: sb.negative,
          mentions: sb.mentions,
          theme_sentiment_score:
            sb.mentions > 0 ? Math.round(((sb.positive - sb.negative) / sb.mentions) * 100) : -100,
          sample_quote: sb.sample_quote,
        };
      })
      .sort(
        (a, b) =>
          b.complaint_count - a.complaint_count ||
          (a.rating ?? 5) - (b.rating ?? 5) ||
          b.total_reviews - a.total_reviews
      )
      .slice(0, 5);

    return {
      rank: idx + 1,
      theme: ct.theme,
      negative_count: ct.negative_count,
      mentions: ct.mentions,
      complaint_share_pct: ct.complaint_share_pct,
      sentiment_score: ct.sentiment_score,
      stores_affected: ct.stores_affected,
      sub4_stores_affected: ct.sub4_stores_affected,
      recommended_action: THEME_RECOMMENDATIONS[ct.theme] || '',
      hardest_hit_stores,
    };
  });

  // State & City summaries
  const stateMap = new Map();
  const cityMap = new Map();

  for (const s of enrichedStores) {
    if (s.state && s.state !== 'Unknown') {
      if (!stateMap.has(s.state)) {
        stateMap.set(s.state, { state: s.state, stores: [], themeNeg: new Map() });
      }
      const st = stateMap.get(s.state);
      st.stores.push(s);
      for (const ts of s.theme_scores) {
        if (ts.negative > 0) {
          st.themeNeg.set(ts.theme, (st.themeNeg.get(ts.theme) || 0) + ts.negative);
        }
      }
    }

    if (s.city && s.city !== 'Unknown') {
      const ck = `${s.city}|||${s.state}`;
      if (!cityMap.has(ck)) {
        cityMap.set(ck, { city: s.city, state: s.state, stores: [], themeNeg: new Map() });
      }
      const ct = cityMap.get(ck);
      ct.stores.push(s);
      for (const ts of s.theme_scores) {
        if (ts.negative > 0) {
          ct.themeNeg.set(ts.theme, (ct.themeNeg.get(ts.theme) || 0) + ts.negative);
        }
      }
    }
  }

  const summarizeGeo = (entry) => {
    const rated = entry.stores.filter((s) => typeof s.rating === 'number');
    const avg = rated.length
      ? round(rated.reduce((a, b) => a + b.rating, 0) / rated.length, 2)
      : null;
    const under4 = rated.filter((s) => s.rating < 4.0).length;
    const topIssueEntry = [...entry.themeNeg.entries()].sort((a, b) => b[1] - a[1])[0];
    return {
      store_count: entry.stores.length,
      avg_rating: avg,
      stores_under_4: under4,
      pct_under_4: rated.length ? round((under4 / rated.length) * 100, 1) : 0,
      total_reviews: entry.stores.reduce((a, b) => a + b.total_reviews, 0),
      top_complaint: topIssueEntry ? topIssueEntry[0] : null,
    };
  };

  const states = Array.from(stateMap.values())
    .map((e) => ({ state: e.state, ...summarizeGeo(e) }))
    .sort((a, b) => b.store_count - a.store_count);

  const cities = Array.from(cityMap.values())
    .map((e) => ({ city: e.city, state: e.state, ...summarizeGeo(e) }))
    .sort((a, b) => b.store_count - a.store_count || b.total_reviews - a.total_reviews);

  const pulledIso = reviewsLog?.pulled_at || storesLog?.pulled_at || new Date().toISOString();
  const dataAsOf = new Date(pulledIso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const usedLlm = reviews.some((r) => r.analysis_model && !['keyword-rules', 'star-rating'].includes(r.analysis_model));

  const dashboard = {
    meta: {
      brand: 'V-Mart Retail',
      data_as_of: dataAsOf,
      pulled_at: pulledIso,
      total_stores: enrichedStores.length,
      rated_stores: ratedStores.length,
      stores_with_pulled_reviews: enrichedStores.filter((s) => s.pulled_reviews > 0).length,
      total_google_reviews: enrichedStores.reduce((a, b) => a + b.total_reviews, 0),
      pulled_reviews: reviews.length,
      text_reviews_analyzed: totalTextReviews,
      negative_text_reviews: totalNegativeTextReviews,
      chain_avg_rating: chainAvgRating,
      median_rating: medianRating,
      stores_under_4: storesUnder4,
      pct_under_4: pctUnder4,
      states_count: states.length,
      cities_count: cities.length,
      min_rank_reviews: rankEligible.length >= 20 ? MIN_RANK_REVIEWS : 0,
      analysis_method: usedLlm
        ? `Gemini LLM (${process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'}) + keyword fallback`
        : 'Keyword rule tagging',
    },
    themes_list: THEMES,
    chain_themes,
    top_3_fixable_problems,
    top10_stores,
    bottom10_stores,
    states,
    cities,
    stores: enrichedStores,
  };

  const outPath = path.join(PUBLIC_DATA_DIR, 'dashboard.json');
  fs.writeFileSync(outPath, JSON.stringify(dashboard));
  const sizeKb = Math.round(fs.statSync(outPath).size / 1024);

  console.log(`\nBuilt dashboard payload -> ${outPath} (${sizeKb} KB)`);
  console.log(
    `Summary: ${dashboard.meta.total_stores} stores | Avg ${dashboard.meta.chain_avg_rating}★ | ${dashboard.meta.pct_under_4}% under 4.0★ | ${dashboard.meta.pulled_reviews} reviews (${dashboard.meta.text_reviews_analyzed} with text)`
  );
  console.log(
    'Top 3 fixable problems:',
    top_3_fixable_problems.map((p) => `${p.theme} (${p.negative_count} complaints)`).join(', ')
  );
}

main();
