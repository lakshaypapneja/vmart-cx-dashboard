import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { THEMES, VALID_THEMES, writeCsv } from './lib/utils.mjs';

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const DATA_DIR = path.join(ROOT, 'data');
const CACHE_PATH = path.join(RAW_DIR, 'analysis-cache.json');

fs.mkdirSync(RAW_DIR, { recursive: true });

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim();
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';

// Deterministic keyword rules (used when GEMINI_API_KEY is not set or as fallback for failed batches)
const KEYWORD_RULES = [
  {
    theme: 'Billing & Queues',
    rx: /\b(billing|bill\b|queue|line|counter|cashier|checkout|wait(ing)?\s*(time|long)?|slow\s*billing|pos|card\s*machine|upi|payment\s*(issue|fail|stuck)|barcode|scanner|token)\b/i,
  },
  {
    theme: 'Staff Behaviour',
    rx: /\b(staff|employee|behaviour|behavior|rude|impolite|arrogant|unhelpful|helpful|polite|friendly|manager|security|guard|salesman|salesperson|service|attitude|misbehav|cooperative)\b/i,
  },
  {
    theme: 'Product Availability',
    rx: /\b(stock|out\s*of\s*stock|size|sizes|available|availability|variety|collection|options|design|designs|fresh\s*stock|old\s*stock|limited|shortage|inventory|not\s*available|no\s*size)\b/i,
  },
  {
    theme: 'Pricing & Value',
    rx: /\b(price|prices|pricing|costly|expensive|overpriced|cheap|affordable|budget|value\s*for\s*money|discount|offer|sale|deal|mrp|rate|rates|worth|economical|reasonable)\b/i,
  },
  {
    theme: 'Cleanliness',
    rx: /\b(clean|cleanliness|dirty|dust|dusty|hygiene|hygienic|tidy|untidy|messy|neat|smell|stink|washroom|toilet|restroom|floor|ac\s*not\s*working|suffocating|hot\s*inside|sweat)\b/i,
  },
  {
    theme: 'Trial Rooms',
    rx: /\b(trial\s*room|changing\s*room|fitting\s*room|dressing\s*room|try\s*room|trial\s*area|mirror|curtain|lock\s*in\s*trial)\b/i,
  },
  {
    theme: 'Parking',
    rx: /\b(parking|park\b|two\s*wheeler|four\s*wheeler|bike\s*park|car\s*park|basement\s*park|valet|no\s*parking|parking\s*space|parking\s*issue|parking\s*charge)\b/i,
  },
  {
    theme: 'Returns & Refunds',
    rx: /\b(return|refund|exchange|replace|replacement|defective|damaged|torn|faulty|credit\s*note|voucher|money\s*back|policy)\b/i,
  },
];

function keywordAnalyzeReview(review) {
  const text = (review.text || '').trim();
  const baseSentiment =
    review.stars >= 4 ? 'positive' : review.stars === 3 ? 'neutral' : 'negative';

  const negCue = /\b(bad|worst|poor|rude|slow|long|dirty|no|not|never|horrible|pathetic|terrible|waste|problem|issue|fail|expensive|costly|overpriced|unavailable|missing|broken|less|limited|crowded|unhelpful)\b/i;
  const posCue = /\b(good|great|nice|best|awesome|excellent|helpful|polite|friendly|clean|affordable|reasonable|cheap|value|wide|huge|fast|quick|smooth|easy|ample|spacious)\b/i;

  const theme_sentiments = [];
  for (const rule of KEYWORD_RULES) {
    if (rule.rx.test(text)) {
      let s = baseSentiment;
      if (review.stars === 3) {
        if (negCue.test(text) && !posCue.test(text)) s = 'negative';
        else if (posCue.test(text) && !negCue.test(text)) s = 'positive';
      }
      theme_sentiments.push({ theme: rule.theme, sentiment: s });
    }
  }

  return {
    sentiment: baseSentiment,
    theme_sentiments,
    reason: text.slice(0, 90) || null,
    quote: text.slice(0, 140) || null,
    model: 'keyword-rules',
  };
}

const BATCH_SCHEMA = {
  type: 'array',
  description: 'Theme and sentiment analysis for each V-Mart store review',
  items: {
    type: 'object',
    properties: {
      review_id: { type: 'string' },
      sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative'] },
      theme_sentiments: {
        type: 'array',
        description:
          'List of themes mentioned in this review, each with its specific sentiment (positive, neutral, or negative). Return [] if none of the 8 themes are mentioned.',
        items: {
          type: 'object',
          properties: {
            theme: { type: 'string', enum: THEMES },
            sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative'] },
          },
          required: ['theme', 'sentiment'],
        },
      },
      reason: {
        type: 'string',
        description: 'Concise one-line summary of the main experience (max 15 words).',
      },
      quote: {
        type: 'string',
        description: 'Short verbatim excerpt (max 140 chars) from the review illustrating the key point.',
      },
    },
    required: ['review_id', 'sentiment', 'theme_sentiments', 'reason', 'quote'],
  },
};

const SYSTEM_PROMPT = `You are a retail customer-experience analyst auditing Google Maps reviews for V-Mart Retail (an Indian value-fashion & family department store chain).
For each review in the JSON array, output:
- review_id: exact review_id from input
- sentiment: overall review sentiment ("positive", "neutral", or "negative")
- theme_sentiments: array of { theme, sentiment } for EVERY theme from the fixed 8-theme list explicitly or clearly referenced in the review. A single review can praise one theme (e.g. Pricing & Value: positive) and complain about another (e.g. Billing & Queues: negative). Return [] if the review is generic (e.g. "Nice place") without referencing any of the 8 themes.
- reason: concise one-line summary (max 15 words) in plain English.
- quote: short verbatim excerpt from the review (max 140 chars).

Fixed 8 themes:
1. Billing & Queues (billing speed, cashiers, queues, checkout counters, payment/UPI/card failures, coupon/OTP issues)
2. Staff Behaviour (rudeness, helpfulness, attentiveness, management, security guards)
3. Product Availability (collection, variety, size availability, fresh vs old stock, out-of-stock items)
4. Pricing & Value (affordability, price vs quality, discounts, offers, value for money, overpriced items)
5. Cleanliness (store hygiene, dusting, tidiness, washrooms, AC/ventilation/maintenance)
6. Trial Rooms (changing/fitting rooms availability, queues, cleanliness, locks, mirrors)
7. Parking (car/bike parking space, charges, convenience)
8. Returns & Refunds (exchange policy, refunds, defective item replacement, credit notes)`;

async function analyzeBatch(ai, batch, attempt = 1) {
  const payload = batch.map((r) => ({
    review_id: r.review_id,
    stars: r.stars,
    text: r.text.slice(0, 600),
  }));

  try {
    const response = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: SYSTEM_PROMPT,
      input: JSON.stringify(payload),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: BATCH_SCHEMA,
      },
    });

    const rawText = response.output_text;
    if (!rawText) throw new Error('Empty output_text from Gemini');
    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed)) throw new Error('Expected JSON array from Gemini');
    return parsed;
  } catch (err) {
    if (attempt < 4) {
      const waitMs = 1500 * Math.pow(2, attempt - 1) + Math.random() * 500;
      console.warn(`  Batch retry ${attempt}/3 after error: ${err.message} (waiting ${Math.round(waitMs)}ms)`);
      await new Promise((r) => setTimeout(r, waitMs));
      return analyzeBatch(ai, batch, attempt + 1);
    }
    throw err;
  }
}

async function main() {
  const reviewsPath = path.join(DATA_DIR, 'reviews.json');
  if (!fs.existsSync(reviewsPath)) {
    console.error('Error: data/reviews.json not found. Run npm run fetch:reviews first.');
    process.exit(1);
  }

  const reviews = JSON.parse(fs.readFileSync(reviewsPath, 'utf8'));
  const cache = fs.existsSync(CACHE_PATH)
    ? JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'))
    : {};

  const toAnalyze = reviews.filter(
    (r) => r.text && r.text.trim().length >= 3 && !cache[r.review_id]
  );

  console.log(
    `Total reviews: ${reviews.length} | With text: ${reviews.filter((r) => r.text?.trim().length >= 3).length} | Cached: ${Object.keys(cache).length} | To analyze: ${toAnalyze.length}`
  );

  if (toAnalyze.length > 0) {
    if (!GEMINI_API_KEY) {
      console.log('GEMINI_API_KEY not set — tagging reviews using deterministic keyword rules...');
      for (const r of toAnalyze) {
        cache[r.review_id] = keywordAnalyzeReview(r);
      }
      fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
    } else {
      console.log(`Tagging ${toAnalyze.length} text reviews with Gemini (${GEMINI_MODEL})...`);
      const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
      const BATCH_SIZE = 30;
      const CONCURRENCY = 10;
      const batches = [];
      for (let i = 0; i < toAnalyze.length; i += BATCH_SIZE) {
        batches.push(toAnalyze.slice(i, i + BATCH_SIZE));
      }

      let completedBatches = 0;
      let fallbackCount = 0;

      for (let i = 0; i < batches.length; i += CONCURRENCY) {
        const group = batches.slice(i, i + CONCURRENCY);
        const results = await Promise.allSettled(
          group.map((batch) => analyzeBatch(ai, batch))
        );

        for (let j = 0; j < results.length; j++) {
          const res = results[j];
          const batch = group[j];
          if (res.status === 'fulfilled') {
            const returnedIds = new Set();
            for (const item of res.value) {
              if (!item || !item.review_id) continue;
              returnedIds.add(item.review_id);
              const tsMap = new Map();
              for (const entry of Array.isArray(item.theme_sentiments) ? item.theme_sentiments : []) {
                if (entry && VALID_THEMES.has(entry.theme)) {
                  const s = ['positive', 'neutral', 'negative'].includes(entry.sentiment)
                    ? entry.sentiment
                    : 'neutral';
                  tsMap.set(entry.theme, { theme: entry.theme, sentiment: s });
                }
              }
              cache[item.review_id] = {
                sentiment: ['positive', 'neutral', 'negative'].includes(item.sentiment)
                  ? item.sentiment
                  : 'neutral',
                theme_sentiments: Array.from(tsMap.values()),
                reason: (item.reason || '').trim() || null,
                quote: (item.quote || '').trim().slice(0, 160) || null,
                model: GEMINI_MODEL,
              };
            }
            // Fallback for any review skipped by LLM in the batch
            for (const r of batch) {
              if (!returnedIds.has(r.review_id)) {
                cache[r.review_id] = keywordAnalyzeReview(r);
                fallbackCount++;
              }
            }
          } else {
            console.warn(
              `  Batch failed permanently (${res.reason?.message || res.reason}) — using keyword-rule fallback for ${batch.length} reviews.`
            );
            for (const r of batch) {
              cache[r.review_id] = keywordAnalyzeReview(r);
              fallbackCount++;
            }
          }
          completedBatches++;
        }

        fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
        console.log(
          `  Progress: ${completedBatches}/${batches.length} batches (${Object.keys(cache).length} cached, ${fallbackCount} keyword-fallback)`
        );
      }
    }
  }

  const enriched = reviews.map((r) => {
    const hasText = Boolean(r.text && r.text.trim().length >= 3);
    const tagged = cache[r.review_id];
    if (tagged) {
      const themeSentiments = Array.isArray(tagged.theme_sentiments) ? tagged.theme_sentiments : [];
      return {
        ...r,
        has_text: true,
        sentiment: tagged.sentiment,
        theme_sentiments: themeSentiments,
        themes: themeSentiments.map((t) => t.theme),
        negative_themes: themeSentiments.filter((t) => t.sentiment === 'negative').map((t) => t.theme),
        reason: tagged.reason,
        quote: tagged.quote,
        analysis_model: tagged.model || GEMINI_MODEL,
      };
    }
    return {
      ...r,
      has_text: hasText,
      sentiment: r.stars >= 4 ? 'positive' : r.stars === 3 ? 'neutral' : 'negative',
      theme_sentiments: [],
      themes: [],
      negative_themes: [],
      reason: null,
      quote: null,
      analysis_model: 'star-rating',
    };
  });

  fs.writeFileSync(reviewsPath, JSON.stringify(enriched, null, 2));

  const csvPath = path.join(DATA_DIR, 'reviews.csv');
  writeCsv(
    csvPath,
    [
      'review_id',
      'place_id',
      'store_name',
      'city',
      'state',
      'stars',
      'published_at',
      'sentiment',
      'themes',
      'negative_themes',
      'reason',
      'text',
    ],
    enriched.map((r) => ({
      ...r,
      themes: r.themes.join('; '),
      negative_themes: r.negative_themes.join('; '),
    }))
  );

  console.log(`\nSaved ${enriched.length} analyzed reviews -> ${reviewsPath} & ${csvPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
