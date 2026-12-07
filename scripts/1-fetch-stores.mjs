import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { getApifyTokens, getAllTokenBudgets, writeCsv } from './lib/utils.mjs';

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const DATA_DIR = path.join(ROOT, 'data');

fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

const GOOGLE_PLACES_API_KEY = process.env.GOOGLE_PLACES_API_KEY?.trim();
const APIFY_TOKENS = getApifyTokens();

// Comprehensive V-Mart Retail search coverage across major Indian states & tier-1/2/3 hubs
const APIFY_SEARCH_QUERIES = [
  // Uttar Pradesh (largest V-Mart footprint)
  'V-Mart Lucknow',
  'V-Mart Kanpur',
  'V-Mart Varanasi',
  'V-Mart Gorakhpur',
  'V-Mart Prayagraj',
  'V-Mart Agra',
  'V-Mart Bareilly',
  'V-Mart Meerut',
  'V-Mart Noida',
  'V-Mart Ghaziabad',
  'V-Mart Aligarh',
  'V-Mart Moradabad',
  'V-Mart Jhansi',
  'V-Mart Ayodhya',
  'V-Mart Uttar Pradesh',
  // Bihar
  'V-Mart Patna',
  'V-Mart Muzaffarpur',
  'V-Mart Gaya',
  'V-Mart Bhagalpur',
  'V-Mart Darbhanga',
  'V-Mart Bihar',
  // Jharkhand
  'V-Mart Ranchi',
  'V-Mart Jamshedpur',
  'V-Mart Dhanbad',
  'V-Mart Jharkhand',
  // Madhya Pradesh
  'V-Mart Indore',
  'V-Mart Bhopal',
  'V-Mart Gwalior',
  'V-Mart Jabalpur',
  'V-Mart Madhya Pradesh',
  // Rajasthan
  'V-Mart Jaipur',
  'V-Mart Jodhpur',
  'V-Mart Kota',
  'V-Mart Udaipur',
  'V-Mart Rajasthan',
  // Uttarakhand & North
  'V-Mart Dehradun',
  'V-Mart Uttarakhand',
  'V-Mart Delhi',
  'V-Mart Haryana',
  'V-Mart Punjab',
  'V-Mart Jammu and Kashmir',
  'V-Mart Himachal Pradesh',
  // West & Central
  'V-Mart Gujarat',
  'V-Mart Chhattisgarh',
  'V-Mart Maharashtra',
  // East & Northeast
  'V-Mart Odisha',
  'V-Mart West Bengal',
  'V-Mart Assam',
  'V-Mart Tripura',
  // South
  'V-Mart Karnataka',
  'V-Mart Telangana',
  'V-Mart Andhra Pradesh',
  'V-Mart Tamil Nadu',
];

const PLACES_SEARCH_STATES = [
  'Uttar Pradesh',
  'Bihar',
  'Jharkhand',
  'Madhya Pradesh',
  'Rajasthan',
  'Uttarakhand',
  'Gujarat',
  'Odisha',
  'Chhattisgarh',
  'West Bengal',
  'Assam',
  'Haryana',
  'Punjab',
  'Delhi',
  'Jammu and Kashmir',
  'Himachal Pradesh',
  'Tripura',
  'Meghalaya',
  'Nagaland',
  'Arunachal Pradesh',
  'Maharashtra',
  'Karnataka',
  'Telangana',
  'Andhra Pradesh',
  'Tamil Nadu',
  'Kerala',
];

const STATE_ALIASES = new Map([
  ['up', 'Uttar Pradesh'],
  ['uttar pradesh', 'Uttar Pradesh'],
  ['bihar', 'Bihar'],
  ['mp', 'Madhya Pradesh'],
  ['madhya pradesh', 'Madhya Pradesh'],
  ['rajasthan', 'Rajasthan'],
  ['jharkhand', 'Jharkhand'],
  ['chhattisgarh', 'Chhattisgarh'],
  ['chattisgarh', 'Chhattisgarh'],
  ['odisha', 'Odisha'],
  ['orissa', 'Odisha'],
  ['assam', 'Assam'],
  ['uttarakhand', 'Uttarakhand'],
  ['uttaranchal', 'Uttarakhand'],
  ['haryana', 'Haryana'],
  ['west bengal', 'West Bengal'],
  ['jammu and kashmir', 'Jammu & Kashmir'],
  ['jammu & kashmir', 'Jammu & Kashmir'],
  ['j&k', 'Jammu & Kashmir'],
  ['himachal pradesh', 'Himachal Pradesh'],
  ['delhi', 'Delhi'],
  ['new delhi', 'Delhi'],
  ['ncr', 'Delhi'],
  ['tripura', 'Tripura'],
  ['punjab', 'Punjab'],
  ['nagaland', 'Nagaland'],
  ['meghalaya', 'Meghalaya'],
  ['manipur', 'Manipur'],
  ['gujarat', 'Gujarat'],
  ['maharashtra', 'Maharashtra'],
  ['chandigarh', 'Chandigarh'],
  ['karnataka', 'Karnataka'],
  ['telangana', 'Telangana'],
  ['andhra pradesh', 'Andhra Pradesh'],
  ['tamil nadu', 'Tamil Nadu'],
  ['kerala', 'Kerala'],
  ['goa', 'Goa'],
  ['sikkim', 'Sikkim'],
  ['arunachal pradesh', 'Arunachal Pradesh'],
  ['mizoram', 'Mizoram'],
  ['puducherry', 'Puducherry'],
]);

function normalizeState(rawState, address = '') {
  if (rawState) {
    const cleaned = rawState.trim().toLowerCase();
    if (STATE_ALIASES.has(cleaned)) return STATE_ALIASES.get(cleaned);
    for (const [alias, canonical] of STATE_ALIASES.entries()) {
      if (cleaned.includes(alias)) return canonical;
    }
    return rawState.trim();
  }
  const addrLower = (address || '').toLowerCase();
  for (const [alias, canonical] of STATE_ALIASES.entries()) {
    if (alias.length > 3 && addrLower.includes(alias)) return canonical;
  }
  return null;
}

function isVMartRetailStore(item) {
  const title = (item.title || item.name || '').trim();
  if (!title) return { ok: false, reason: 'missing_title' };
  const lowerTitle = title.toLowerCase();

  // Must match "V-Mart", "V Mart", or "VMart" as a standalone brand token
  if (!/(?:^|[\s(\-|–—])v[\s.\-]*mart(?:$|[\s)\-|–—.,/])/i.test(title) && !/^v[\s.\-]*mart/i.test(title)) {
    return { ok: false, reason: 'non_vmart_name' };
  }

  // Exclude unrelated local lookalikes, offices, warehouses, and non-fashion businesses
  const excludeTitlePatterns = [
    /head\s*office/i,
    /corporate\s*office/i,
    /regional\s*office/i,
    /warehouse/i,
    /godown/i,
    /distribution\s*cent/i,
    /pharmacy|medical|chemist|hospital|clinic|dental|lab/i,
    /kirana|provision|fruits|vegetables|dairy|bakery|sweets|meat|chicken|fish/i,
    /hardware|plywood|tiles|marble|sanitary|paint|cement|electricals/i,
    /mobile\s*repair|computer|laptop|printer/i,
    /jewel|gold|optical|watch\s*repair/i,
    /hotel|resort|restaurant|cafe|dhaba|bar|liquor|wine/i,
    /school|college|academy|institute|coaching/i,
    /parking|taxi|travels|tours|logistics|courier|transport/i,
    /petrol|fuel|auto|tyre|motors|garage|car\s*wash/i,
    /salon|spa|gym|fitness/i,
    /real\s*estate|properties|builders|developers/i,
    /atm\b/i,
  ];
  for (const rx of excludeTitlePatterns) {
    if (rx.test(lowerTitle)) {
      return { ok: false, reason: `excluded_title:${rx.source}` };
    }
  }

  const catLower = (item.categoryName || '').toLowerCase();
  const nonRetailCat = /(warehouse|parking|taxi|office|logistics|corporate|pharmacy|hospital|clinic|restaurant|hotel|school|bank|atm|real estate|hardware|auto|electronics repair|salon|gym|bakery|liquor)/;
  if (catLower && nonRetailCat.test(catLower)) {
    return { ok: false, reason: `non_retail_category:${item.categoryName}` };
  }

  // Filter out tiny local "V Mart Grocery/Supermarket" kirana lookalikes that are clearly not V-Mart Retail
  const looksOfficialVMart = /v-mart|v\s*mart\s*(retail|fashion|shopping|mall|store|-)|vmart/i.test(title);
  const revCount = Number(item.reviewsCount ?? item.total_reviews ?? 0) || 0;
  if (
    catLower &&
    /(indian grocery|grocery store|general store|convenience store|fruit and vegetable)/.test(catLower) &&
    !looksOfficialVMart &&
    revCount < 50
  ) {
    return { ok: false, reason: `small_grocery_lookalike:${item.categoryName}` };
  }

  // Must be in India if countryCode is present
  const cc = (item.countryCode || '').toUpperCase();
  if (cc && cc !== 'IN') {
    return { ok: false, reason: `non_india:${cc}` };
  }

  if (item.permanentlyClosed === true || item.temporarilyClosed === true) {
    return { ok: false, reason: item.permanentlyClosed ? 'permanently_closed' : 'temporarily_closed' };
  }

  return { ok: true };
}

async function fetchViaGooglePlaces() {
  console.log('Using official Google Places API (Text Search v1)...');
  const rawPlaces = [];
  const seenIds = new Set();

  for (const state of PLACES_SEARCH_STATES) {
    let pageToken = undefined;
    let page = 0;
    do {
      const body = {
        textQuery: `V-Mart Retail store in ${state}, India`,
        languageCode: 'en',
        regionCode: 'IN',
        pageSize: 20,
      };
      if (pageToken) body.pageToken = pageToken;

      const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': GOOGLE_PLACES_API_KEY,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.addressComponents,places.location,places.rating,places.userRatingCount,places.googleMapsUri,places.businessStatus,places.primaryTypeDisplayName,nextPageToken',
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Places API error for ${state}: ${res.status} ${err}`);
      }

      const data = await res.json();
      for (const p of data.places || []) {
        if (!seenIds.has(p.id)) {
          seenIds.add(p.id);
          const cityComp = (p.addressComponents || []).find(
            (c) => c.types?.includes('locality') || c.types?.includes('administrative_area_level_3')
          );
          const stateComp = (p.addressComponents || []).find((c) =>
            c.types?.includes('administrative_area_level_1')
          );
          rawPlaces.push({
            placeId: p.id,
            title: p.displayName?.text || null,
            address: p.formattedAddress || null,
            city: cityComp?.longText || null,
            state: stateComp?.longText || null,
            location: p.location
              ? { lat: p.location.latitude, lng: p.location.longitude }
              : null,
            totalScore: p.rating ?? null,
            reviewsCount: p.userRatingCount ?? 0,
            url: p.googleMapsUri || null,
            countryCode: 'IN',
            permanentlyClosed: p.businessStatus === 'CLOSED_PERMANENTLY',
            temporarilyClosed: p.businessStatus === 'CLOSED_TEMPORARILY',
            categoryName: p.primaryTypeDisplayName?.text || null,
            _searchState: state,
          });
        }
      }

      pageToken = data.nextPageToken;
      page++;
      if (pageToken) await new Promise((r) => setTimeout(r, 1500));
    } while (pageToken && page < 3);

    console.log(`  ${state}: total unique raw places so far = ${rawPlaces.length}`);
  }

  return rawPlaces;
}

async function fetchViaApify() {
  const budgets = await getAllTokenBudgets(APIFY_TOKENS);
  budgets.sort((a, b) => b.remaining - a.remaining);
  const chosen = budgets[0];
  if (!chosen || chosen.remaining < 0.2) {
    throw new Error('No Apify token with sufficient remaining budget.');
  }

  console.log(
    `Using Apify Token #${chosen.index} ($${chosen.remaining.toFixed(2)} remaining) for compass/crawler-google-places...`
  );

  const input = {
    searchStringsArray: APIFY_SEARCH_QUERIES,
    countryCode: 'in',
    language: 'en',
    maxCrawledPlacesPerSearch: 35,
    maxReviews: 0,
    maxImages: 0,
    maxQuestions: 0,
    includeWebResults: false,
    scrapeContacts: false,
    scrapeDirectories: false,
    scrapeTableReservationProvider: false,
  };

  const maxChargeUsd = process.env.APIFY_MAX_STORES_USD || Math.min(2.6, Math.max(0.5, chosen.remaining - 0.15)).toFixed(2);
  const startUrl = `https://api.apify.com/v2/acts/compass~crawler-google-places/runs?token=${encodeURIComponent(chosen.token)}&maxTotalChargeUsd=${maxChargeUsd}`;

  const startRes = await fetch(startUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!startRes.ok) {
    throw new Error(`Failed to start Apify actor: ${startRes.status} ${await startRes.text()}`);
  }

  const runInfo = (await startRes.json()).data;
  const runId = runInfo.id;
  const datasetId = runInfo.defaultDatasetId;
  console.log(`Started Apify run ${runId} (maxCharge=$${maxChargeUsd}, dataset=${datasetId}), polling...`);

  let status = runInfo.status;
  let usageUsd = 0;
  while (!['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'].includes(status)) {
    await new Promise((r) => setTimeout(r, 8000));
    const pollRes = await fetch(
      `https://api.apify.com/v2/actor-runs/${runId}?token=${encodeURIComponent(chosen.token)}`
    );
    const pollData = (await pollRes.json()).data;
    status = pollData.status;
    usageUsd = pollData.usageTotalUsd || 0;
    console.log(`  Run status: ${status} | cost so far: $${usageUsd.toFixed(4)}`);
  }

  console.log(`Apify store discovery finished with status=${status}, cost=$${usageUsd.toFixed(4)}`);

  const itemsRes = await fetch(
    `https://api.apify.com/v2/datasets/${datasetId}/items?token=${encodeURIComponent(chosen.token)}&clean=true&format=json`
  );
  if (!itemsRes.ok) {
    throw new Error(`Failed to download dataset ${datasetId}: ${itemsRes.status}`);
  }
  return await itemsRes.json();
}

async function main() {
  if (!GOOGLE_PLACES_API_KEY && APIFY_TOKENS.length === 0) {
    console.error('Error: Set GOOGLE_PLACES_API_KEY or APIFY_TOKENS in .env');
    process.exit(1);
  }

  const rawItems = GOOGLE_PLACES_API_KEY
    ? await fetchViaGooglePlaces()
    : await fetchViaApify();

  const rawPath = path.join(RAW_DIR, 'stores-raw.json');
  fs.writeFileSync(rawPath, JSON.stringify(rawItems, null, 2));
  console.log(`Saved ${rawItems.length} raw items to ${rawPath}`);

  const deduped = new Map();
  const excluded = [];
  const missingDataLog = [];

  for (const item of rawItems) {
    const placeId = item.placeId || item.place_id || item.cid;
    if (!placeId) {
      excluded.push({ title: item.title || null, reason: 'missing_place_id' });
      continue;
    }

    const check = isVMartRetailStore(item);
    if (!check.ok) {
      excluded.push({ place_id: placeId, title: item.title || item.name, reason: check.reason });
      continue;
    }

    const existing = deduped.get(placeId);
    const revCount = Number(item.reviewsCount ?? item.total_reviews ?? 0) || 0;
    if (existing && existing.total_reviews >= revCount) {
      continue;
    }

    const lat = item.location?.lat ?? item.lat ?? null;
    const lng = item.location?.lng ?? item.lng ?? null;
    const address = item.address || item.street || null;
    const state = normalizeState(item.state, address || '');
    const city = item.city?.trim() || null;
    const rating =
      typeof item.totalScore === 'number'
        ? item.totalScore
        : typeof item.rating === 'number'
          ? item.rating
          : null;
    const mapsUrl =
      item.url ||
      (placeId ? `https://www.google.com/maps/place/?q=place_id:${placeId}` : null);

    const store = {
      place_id: placeId,
      name: (item.title || item.name || '').trim(),
      address,
      city,
      state,
      lat,
      lng,
      rating,
      total_reviews: revCount,
      maps_url: mapsUrl,
      category: item.categoryName || null,
    };

    const missingFields = [];
    if (!store.city) missingFields.push('city');
    if (!store.state) missingFields.push('state');
    if (store.lat === null || store.lng === null) missingFields.push('lat_lng');
    if (store.rating === null) missingFields.push('rating');
    if (store.total_reviews === 0) missingFields.push('reviews');
    if (missingFields.length > 0) {
      missingDataLog.push({ place_id: placeId, name: store.name, missing: missingFields });
    }

    deduped.set(placeId, store);
  }

  const MIN_STORE_REVIEWS = Number(process.env.MIN_STORE_REVIEWS || 10);
  const stores = Array.from(deduped.values())
    .filter((s) => s.total_reviews >= MIN_STORE_REVIEWS)
    .sort((a, b) => b.total_reviews - a.total_reviews);

  const jsonPath = path.join(DATA_DIR, 'stores.json');
  fs.writeFileSync(jsonPath, JSON.stringify(stores, null, 2));

  const csvPath = path.join(DATA_DIR, 'stores.csv');
  writeCsv(
    csvPath,
    ['place_id', 'name', 'address', 'city', 'state', 'lat', 'lng', 'rating', 'total_reviews', 'maps_url', 'category'],
    stores
  );

  const statesCovered = [...new Set(stores.map((s) => s.state).filter(Boolean))].sort();
  const logPath = path.join(RAW_DIR, 'stores-log.json');
  fs.writeFileSync(
    logPath,
    JSON.stringify(
      {
        pulled_at: new Date().toISOString(),
        source: GOOGLE_PLACES_API_KEY ? 'google_places_api' : 'apify_crawler_google_places',
        raw_count: rawItems.length,
        cleaned_store_count: stores.length,
        excluded_count: excluded.length,
        missing_data_count: missingDataLog.length,
        states_covered: statesCovered,
        missing_data: missingDataLog,
        excluded_sample: excluded.slice(0, 60),
      },
      null,
      2
    )
  );

  console.log(`\nCleaned ${stores.length} unique V-Mart stores -> ${jsonPath} & ${csvPath}`);
  console.log(`States covered (${statesCovered.length}): ${statesCovered.join(', ')}`);
  console.log(`Excluded ${excluded.length} unrelated/closed items; logged ${missingDataLog.length} stores with partial fields.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
