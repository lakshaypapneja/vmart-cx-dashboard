import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { getApifyTokens, getAllTokenBudgets, writeCsv } from './lib/utils.mjs';

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const DATA_DIR = path.join(ROOT, 'data');

fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

const APIFY_TOKENS = getApifyTokens();

async function main() {
  if (APIFY_TOKENS.length === 0) {
    console.error('Error: APIFY_TOKENS (or APIFY_TOKEN) is required in .env to pull Google Maps reviews.');
    process.exit(1);
  }

  const storesPath = path.join(DATA_DIR, 'stores.json');
  if (!fs.existsSync(storesPath)) {
    console.error('Error: data/stores.json not found. Run npm run fetch:stores first.');
    process.exit(1);
  }

  const stores = JSON.parse(fs.readFileSync(storesPath, 'utf8'));
  const storesWithReviews = stores.filter((s) => s.total_reviews > 0 && s.maps_url);

  let budgets = await getAllTokenBudgets(APIFY_TOKENS);
  let totalRemaining = budgets.reduce((sum, b) => sum + Math.max(0, b.remaining - 0.12), 0);

  console.log('Apify token budgets:');
  for (const b of budgets) {
    console.log(
      `  Token #${b.index}: $${b.used.toFixed(2)} used / $${b.max.toFixed(2)} max ($${b.remaining.toFixed(2)} remaining)`
    );
  }

  let reviewsPerStore = Math.min(100, Math.max(10, Number(process.env.REVIEWS_PER_STORE || 50)));

  // compass/google-maps-reviews-scraper costs ~$0.0006 per review on Apify FREE tier
  const estimatedCostPerReview = 0.00062;
  const maxAffordableReviews = Math.floor(Math.max(0.2, totalRemaining) / estimatedCostPerReview);
  const affordablePerStore = Math.max(
    10,
    Math.min(100, Math.floor(maxAffordableReviews / Math.max(1, storesWithReviews.length)))
  );

  if (reviewsPerStore > affordablePerStore) {
    console.log(
      `Adjusting REVIEWS_PER_STORE from ${reviewsPerStore} -> ${affordablePerStore} to fit safely across ${budgets.length} Apify token(s) ($${totalRemaining.toFixed(2)} usable credit).`
    );
    reviewsPerStore = affordablePerStore;
  }

  console.log(
    `Fetching up to ${reviewsPerStore} newest reviews for ${storesWithReviews.length} V-Mart stores (${stores.length} total)...`
  );

  const CHUNK_SIZE = 55;
  const CHUNK_CONCURRENCY = Number(process.env.APIFY_CONCURRENCY || 3);
  const chunks = [];
  for (let i = 0; i < storesWithReviews.length; i += CHUNK_SIZE) {
    chunks.push(storesWithReviews.slice(i, i + CHUNK_SIZE));
  }
  const totalChunks = chunks.length;
  const allRawReviews = [];
  const runLogs = [];

  async function runChunk(chunk, chunkIdx, chosen) {
    const startUrls = chunk.map((s) => ({
      url: s.maps_url,
      userData: { place_id: s.place_id, store_name: s.name },
    }));

    const input = {
      startUrls,
      maxReviews: reviewsPerStore,
      reviewsSort: 'newest',
      language: 'en',
      personalData: false,
    };

    const startRes = await fetch(
      `https://api.apify.com/v2/acts/compass~google-maps-reviews-scraper/runs?token=${encodeURIComponent(chosen.token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }
    );

    if (!startRes.ok) {
      throw new Error(
        `Failed to start chunk ${chunkIdx}/${totalChunks} on Token #${chosen.index}: ${startRes.status} ${await startRes.text()}`
      );
    }

    const runInfo = (await startRes.json()).data;
    console.log(
      `Started chunk ${chunkIdx}/${totalChunks} on Token #${chosen.index}: run=${runInfo.id} (${chunk.length} stores)`
    );

    let status = runInfo.status;
    let usageUsd = 0;
    while (!['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'].includes(status)) {
      await new Promise((r) => setTimeout(r, 10000));
      const pollRes = await fetch(
        `https://api.apify.com/v2/actor-runs/${runInfo.id}?token=${encodeURIComponent(chosen.token)}`
      );
      const pollData = (await pollRes.json()).data;
      status = pollData.status;
      usageUsd = pollData.usageTotalUsd || 0;
      console.log(`  Chunk ${chunkIdx}/${totalChunks}: status=${status} | cost=$${usageUsd.toFixed(4)}`);
    }

    const itemsRes = await fetch(
      `https://api.apify.com/v2/datasets/${runInfo.defaultDatasetId}/items?token=${encodeURIComponent(chosen.token)}&clean=true&format=json`
    );
    if (!itemsRes.ok) {
      throw new Error(`Failed to fetch dataset ${runInfo.defaultDatasetId}: ${itemsRes.status}`);
    }
    const chunkItems = await itemsRes.json();
    console.log(`  Finished chunk ${chunkIdx}/${totalChunks}: ${chunkItems.length} raw reviews ($${usageUsd.toFixed(4)})`);
    return {
      log: {
        chunk: chunkIdx,
        token_index: chosen.index,
        run_id: runInfo.id,
        status,
        usage_usd: +usageUsd.toFixed(4),
        stores_in_chunk: chunk.length,
        records: chunkItems.length,
      },
      items: chunkItems,
    };
  }

  for (let i = 0; i < chunks.length; i += CHUNK_CONCURRENCY) {
    const wave = chunks.slice(i, i + CHUNK_CONCURRENCY);
    budgets = await getAllTokenBudgets(APIFY_TOKENS);
    budgets.sort((a, b) => b.remaining - a.remaining);
    const chosen = budgets[0];

    if (!chosen || chosen.remaining < 0.25) {
      console.warn(`Apify budget nearly exhausted ($${(chosen?.remaining ?? 0).toFixed(2)} left). Stopping.`);
      break;
    }

    const results = await Promise.allSettled(
      wave.map((chunk, idx) => runChunk(chunk, i + idx + 1, chosen))
    );

    for (const r of results) {
      if (r.status === 'fulfilled') {
        runLogs.push(r.value.log);
        allRawReviews.push(...r.value.items);
      } else {
        console.error('  Chunk error:', r.reason?.message || r.reason);
      }
    }
  }

  const rawPath = path.join(RAW_DIR, 'reviews-raw.json');
  fs.writeFileSync(rawPath, JSON.stringify(allRawReviews, null, 2));
  console.log(`Saved ${allRawReviews.length} raw reviews -> ${rawPath}`);

  // Build lookups
  const storeById = new Map(stores.map((s) => [s.place_id, s]));
  const storeByUrl = new Map(stores.filter((s) => s.maps_url).map((s) => [s.maps_url, s]));

  const dedupedReviews = new Map();
  const reviewsPerStoreMap = new Map();

  for (const r of allRawReviews) {
    if (r.error && !r.reviewId && !r.stars) continue;

    const placeId =
      r.placeId ||
      r.place_id ||
      storeByUrl.get(r.url)?.place_id ||
      storeByUrl.get(r.searchPageUrl)?.place_id ||
      null;

    if (!placeId || !storeById.has(placeId)) continue;

    const stars = Number(r.stars ?? r.rating ?? 0);
    if (!stars || stars < 1 || stars > 5) continue;

    const text = (r.textTranslated || r.text || '').trim();
    const publishedAt = r.publishedAtDate || r.publishAt || null;
    const reviewId =
      r.reviewId ||
      `${placeId}::${publishedAt || 'nodate'}::${stars}::${text.slice(0, 40)}`;

    if (dedupedReviews.has(reviewId)) continue;

    const store = storeById.get(placeId);
    const cleaned = {
      review_id: reviewId,
      place_id: placeId,
      store_name: store.name,
      city: store.city,
      state: store.state,
      stars,
      text,
      original_text: (r.text || '').trim(),
      published_at: publishedAt,
      likes: Number(r.likesCount || 0),
    };

    dedupedReviews.set(reviewId, cleaned);
    reviewsPerStoreMap.set(placeId, (reviewsPerStoreMap.get(placeId) || 0) + 1);
  }

  const reviews = Array.from(dedupedReviews.values()).sort((a, b) => {
    const da = a.published_at ? Date.parse(a.published_at) : 0;
    const db = b.published_at ? Date.parse(b.published_at) : 0;
    return db - da;
  });

  const jsonPath = path.join(DATA_DIR, 'reviews.json');
  fs.writeFileSync(jsonPath, JSON.stringify(reviews, null, 2));

  const csvPath = path.join(DATA_DIR, 'reviews.csv');
  writeCsv(
    csvPath,
    ['review_id', 'place_id', 'store_name', 'city', 'state', 'stars', 'published_at', 'likes', 'text'],
    reviews
  );

  const missingReviewsStores = stores
    .filter((s) => (reviewsPerStoreMap.get(s.place_id) || 0) === 0)
    .map((s) => ({
      place_id: s.place_id,
      name: s.name,
      city: s.city,
      state: s.state,
      reported_total_reviews: s.total_reviews,
    }));

  const logPath = path.join(RAW_DIR, 'reviews-log.json');
  fs.writeFileSync(
    logPath,
    JSON.stringify(
      {
        pulled_at: new Date().toISOString(),
        target_reviews_per_store: reviewsPerStore,
        runs: runLogs,
        raw_records: allRawReviews.length,
        cleaned_reviews: reviews.length,
        text_reviews: reviews.filter((r) => r.text.length > 0).length,
        stores_with_pulled_reviews: reviewsPerStoreMap.size,
        stores_missing_reviews_count: missingReviewsStores.length,
        stores_missing_reviews: missingReviewsStores,
      },
      null,
      2
    )
  );

  console.log(`\nCleaned ${reviews.length} unique reviews (${reviews.filter((r) => r.text.length > 0).length} with text) -> ${jsonPath} & ${csvPath}`);
  console.log(`Covered ${reviewsPerStoreMap.size}/${stores.length} stores.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
