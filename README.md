# V-Mart Store Review & CX Dashboard

A fast, mobile-friendly static dashboard (React + TypeScript + Vite + Tailwind CSS + Recharts + Leaflet) that benchmarks customer experience across V-Mart Retail stores in India using public Google Maps reviews, AI/keyword theme tagging, and per-theme sentiment scoring.

Deployable directly to **GitHub Pages** (workflow included in `.github/workflows/deploy.yml`).

## Features

- **Home KPIs**: Total stores, chain average & median rating, `% of stores under 4.0★`, total reviews analyzed, and a prominent **"Data as of"** date.
- **Global Filters**: Filter the entire dashboard by **State**, **City**, and **Rating band** (`4.3★+`, `4.0–4.29★`, `<4.0★`, `3.5–3.99★`, `<3.5★`).
- **Insight Panel**: The **3 biggest fixable problems** chain-wide, with operational recommendations and the **hardest-hit stores** (with real customer quotes).
- **Top 10 & Bottom 10 Stores**: Highest- and lowest-rated V-Mart stores with 90-day trend deltas and top complaint tags.
- **Theme Chart (Chain-Wide & Per-Store)**: Interactive bar chart across all 8 operational themes (`Billing & Queues`, `Staff Behaviour`, `Product Availability`, `Pricing & Value`, `Cleanliness`, `Trial Rooms`, `Parking`, `Returns & Refunds`) with toggle between **Complaint Volume** and **Net Sentiment Score (-100 to +100)**, plus a per-store switcher.
- **Pan-India Store Map**: Interactive Leaflet map color-coded by rating band with store popups and direct links to each Store Page and Google Maps.
- **Dedicated Store Page** (`#store/<place_id>`): Monthly rating trend line chart, per-theme sentiment breakdown, and filterable recent reviews (by star rating and theme).
- **Store Directory & Export**: Searchable, sortable table of all stores with one-click filtered CSV export.

## Project Data Outputs

Running the pipeline saves both **JSON** and **CSV** files:
- `data/stores.json` & `data/stores.csv` — Deduplicated V-Mart stores (by Google `place_id`)
- `data/reviews.json` & `data/reviews.csv` — Scraped & theme-tagged reviews
- `public/data/dashboard.json` — Pre-aggregated static payload consumed by the dashboard

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure `.env`

Copy `.env.example` to `.env` and add your keys (never commit `.env`):

```bash
cp .env.example .env
```

| Variable | Required | Description |
|---|---|---|
| `APIFY_TOKENS` | Yes (for reviews) | One or more comma-separated Apify API tokens. The scraper automatically checks remaining credit on each token and rotates across them. |
| `GOOGLE_PLACES_API_KEY` | Optional | If provided, Step 1 uses Google Places API (New) for store discovery instead of Apify, saving Apify credit for reviews. |
| `GEMINI_API_KEY` | Optional (recommended) | Google Gemini API key for LLM theme & per-theme sentiment tagging. If omitted, Step 3 automatically uses deterministic keyword rules. |
| `REVIEWS_PER_STORE` | Optional (default `50`) | Target newest reviews per store (`50`–`100` recommended; automatically adjusted if needed to fit remaining Apify credit). |
| `GEMINI_MODEL` | Optional (default `gemini-3.5-flash-lite`) | Gemini model used for batched review analysis. |

## How to Refresh the Data

Run the full 4-step pipeline with one command:

```bash
npm run refresh-data
```

Or run each stage individually:

```bash
npm run fetch:stores     # 1. Discover V-Mart stores across India, filter unrelated listings, dedupe by place_id -> data/stores.{json,csv}
npm run fetch:reviews    # 2. Pull newest Google Maps reviews across Apify token pool -> data/reviews.{json,csv}
npm run analyze:reviews  # 3. Tag reviews across 8 themes + per-theme sentiment (cached in data/raw/analysis-cache.json)
npm run compute:metrics  # 4. Aggregate chain/state/city/store metrics & top 3 fixable problems -> public/data/dashboard.json
```

After refreshing data, rebuild the static site:

```bash
npm run build
```

## Local Development & GitHub Pages Deployment

```bash
# Local dev server
npm run dev

# Build static production bundle -> dist/
npm run build

# Preview production build locally
npm run preview
```

### Deploy to GitHub Pages

1. Push this repository (including `public/data/dashboard.json`) to GitHub on the `main` branch.
2. In your GitHub repo, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` workflow will automatically build `dist/` and publish it to GitHub Pages on every push to `main`.
