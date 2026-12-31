<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-horizontal-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="public/logo-horizontal-light.png">
    <img alt="SkyClaim" src="public/logo-horizontal-dark.png" width="560">
  </picture>
</p>

# SkyClaim · Telegraph Season II Part 2 (Miners, Eval Pool & Adapters) & Part 1 Flight Claim Demo
### Telegraph Protocol Season II · Part 2 Submission (34 Registered Miners / 29 Active + #7817 Approved 4/5, 42 Intents, 34 Eval Intents, 71 Anjoman Entries)

[**Live Web App & Miner APIs**](https://skyclaimpro.vercel.app) · [**Health & Part 2 Status API**](https://skyclaimpro.vercel.app/api/health) · [**Adapter Health (`#3233`, `#3234`, `#3236`)**](https://8080-agrlm2lwzgbjvr4obpcc6gidkq.instabox.tech/healthz) · [**Part 2 Submission Guide**](part2/SUBMISSION_GUIDE.md) · [**Telegram Bot (`@SkyClaimprobot`)**](https://t.me/SkyClaimprobot) · [**Part 1 Demo Video**](https://x.com/kellycryptos/status/2127290312879952237)

> **Telegraph Season II Part 2 Scope**: The core Part 2 deliverable is **34 Telegraph Miners (`#6764`–`#6779`, `#7808`–`#7817`, `#7897`–`#7904`)** backed by 38 real-data/deterministic `/api/miner/*` routes on Vercel (live devnode check `2026-12-31T21:58Z`: **`29` `active` + `#7817` `approved 4/5` [`30` passing / `42` intents]** [prior rank **`16/159`** active miners, **`21/159`** active intents, **`56/159`** requests (`109`)], **`1` `queued`** [`#7904` `weather-forecast`, `q#34`], **`3` `rejected`** [`#7899` `2/5`, `#7901` `2/5`, `#7813` updated v7]), **34 Eval Pool intents** (`600` local pairs + `15` truth sources in `part2/eval/`; live devnode `2026-12-31`: **`560` `eligible` out of `974` uploaded**), **3 fresh ultra-gentle v2 ABI 4 Evaluator Adapters (`#3233`, `#3234`, `#3236`, `pending` eval; prior `#2471`–`#2474` withdrawn)**, and **71 SIWE-signed HTTP 201 entries** (`34 MINER + 3 WASM + 34 EVAL`) on [Anjoman](https://www.anjoman.ai). The Part 1 consumer EU261/UK261 flight-claim web app and `@SkyClaimprobot` Telegram bot remain live as interactive demonstrations of `TRAVEL_DISRUPTION_GENERAL` + `WEATHER_CHECK_TEMPERATURE`, plus `#6765` archive weather, `#7811` email extraction, and `#7812` letter proofreading.

### Build Overview (Telegraph Season II · Part 2)

- **Track 1 — Miners Brief:** [`part2/docs/MINERS_BRIEF.md`](part2/docs/MINERS_BRIEF.md) — live miner endpoints, upstream sources, and verification commands.
- **Track 3 — Eval Pool Brief:** [`part2/docs/EVAL_BRIEF.md`](part2/docs/EVAL_BRIEF.md) — dataset schemas, pinned `source_url` provenance, and verification commands.
- **90-Second Part 2 Video Script:** [`part2/docs/VIDEO_SCRIPT.md`](part2/docs/VIDEO_SCRIPT.md) — optional shoot-ready walkthrough script.
- **Full Submission Index:** [`part2/SUBMISSION_GUIDE.md`](part2/SUBMISSION_GUIDE.md) — Sepolia tx hashes for all 34 miners (`29` active), 3 v2 ABI 4 adapters (`#3233`, `#3234`, `#3236`), and 71 Anjoman entries.

| Component | Details | Evidence / Links |
| :--- | :--- | :--- |
| **Registration Wallet (Sepolia)** | `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` · Anjoman ID `b3e18164-3d7b-4d24-b8c5-5a45ca281091` | [`registered-miners.json`](part2/evidence/registered-miners.json) · [`SUBMISSION_GUIDE.md`](part2/SUBMISSION_GUIDE.md) |
| **Track 1 — Registered Miners** | **34 miners (`#6764`–`#6779`, `#7808`–`#7817`, `#7897`–`#7904`)** across **46 bonded intents** backed by 38 live `/api/miner/*` routes (**`29/34` `active` / `41` active intents**, rank **`16/159`** builders, `1` `pending` [`#7904`], `4` `rejected` [`#7813`, `#7817`, `#7899`, `#7901`]) | [`registered-miners.json`](part2/evidence/registered-miners.json) · [`public/miners/`](public/miners/) · [`MINERS_BRIEF.md`](part2/docs/MINERS_BRIEF.md) |
| **Track 3 — Eval Pool Material** | **34 canonical intents** · **600 local pairs + 15 `truth_source` files** in `part2/eval/` (incl. 7 hardened zero-key batches uploaded 26 Dec with `0` `material_check` rejections: `WEATHER_FORECAST_VERIFY_GENERAL`, `CVE_LOOKUP_CVSS`, `ONCHAIN_TX_LOOKUP_GENERAL`, `CROSS_CHAIN_STATE_VERIFY_GENERAL`, `REGULATORY_FILING_MONITOR_GENERAL`, `THREAT_INTELLIGENCE_INDICATOR`, `SSL_VERIFICATION_CERT`; all script-generated rows carry `source_kind: "synthetic"` with pinned `source_url` links) · **`560` `eligible` out of `974` uploaded** on `devnode` (`2026-12-31`) | [`part2/eval/`](part2/eval/) · [`EVAL_BRIEF.md`](part2/docs/EVAL_BRIEF.md) · [`evalpool.ts`](part2/scripts/evalpool.ts) |
| **Track 2 — Evaluator Adapters** | **3 fresh ultra-gentle v2 ABI 4 adapters (`pending` eval, `2026-12-31`)**: `#3233` `PLAGIARISM_DETECTION` (`32/32`, leakage fixed, vs `#2524` `0.7931`), `#3234` `AIR_QUALITY_INDEX` (`32/32`, 2024 EPA math fixed, vs `#1133` `0.8000`), `#3236` `CODE_GENERATION` (`34/40`, zero overfitting, vs `#2864` `0.8333`). Served via InstaBox `multiexec` (`lanes=4, batch=true, lazy_swap=false`, 15-min GitHub Actions keepalive). | [healthz](https://8080-agrlm2lwzgbjvr4obpcc6gidkq.instabox.tech/healthz) · [`retrain_adapters_colab.ipynb`](part2/adapter-kit/retrain_adapters_colab.ipynb) · [`registered-wasm.json`](part2/evidence/registered-wasm.json) |
| **On-Chain Adapter Proofs (Sepolia)** | `#3233` `PLAGIARISM_DETECTION` · `#3234` `AIR_QUALITY_INDEX` · `#3236` `CODE_GENERATION` *(prior `#2471`–`#2474` and `#2181`–`#2183` rejected & withdrawn `HTTP 204`; old `#2125`–`#2130` deregistered)* | [`0xeb6791ae...`](https://sepolia.etherscan.io/tx/0xeb6791aec1896dce3e80e1a4cbac9fde64aa3a6f0039ece20925eb9537967b84) · [`0x9cc71997...`](https://sepolia.etherscan.io/tx/0x9cc719971d055066a75a598411315fc5e53d2eefd0da2f755ccbc17d030b1f0d) · [`0xc0222ce6...`](https://sepolia.etherscan.io/tx/0xc0222ce6f61ff9cd1b83564293fb65f491df9b6d2d05d7ecae85b5e6da8413a4) |
| **Anjoman & GitHub Missions** | **71 SIWE-signed HTTP 201 entries** (`34` MINER + `3` WASM + `34` EVAL) · **18/18** Mission Issues (`/claim` & `/submit` on `#189`–`#203`, `#266`–`#268`) | [`hackathon-submissions.json`](part2/evidence/hackathon-submissions.json) · [`mcp-usage-log.md`](part2/evidence/mcp-usage-log.md) |
| **Live Deployment & Demo Bot** | Next.js web app + 20 `/api/miner/*` routes + `/api/health` on Vercel (`31/31` live checks HTTP 200/expected on 26 Dec) · Telegram bot `@SkyClaimprobot` (`secretProtected: true`) | [`skyclaimpro.vercel.app`](https://skyclaimpro.vercel.app) · [`/api/health`](https://skyclaimpro.vercel.app/api/health) · [`@SkyClaimprobot`](https://t.me/SkyClaimprobot) |

**Key Identifiers:**
- **Sepolia Registry Diamond (Part 2):** `0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b`
- **Base Sepolia Diamond (Part 1 x402):** `0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8`
- **Base Sepolia Circle USDC:** `0x036CbD53842c5426634e7929541eC2318f3dCF7e`
- **Telegraph Devnode:** `https://devnode.telegraphprotocol.com`

**Quick Verification:**
```bash
# Local zero-env checks (type-check, 19 SkyClaim tests, 5 Solana tests, 16 YAML schemas)
npm install && npx tsc --noEmit && npm test && npx tsx part2/scripts/validate-yamls.ts

# Live miner endpoints (no API keys or wallet required)
curl -s "https://skyclaimpro.vercel.app/api/miner/crypto-price?asset=BTC"
curl -s "https://skyclaimpro.vercel.app/api/miner/cve?cve_id=CVE-2024-3094"
curl -s "https://skyclaimpro.vercel.app/api/miner/disruption?route_or_flight=JFK"
curl -s "https://skyclaimpro.vercel.app/api/miner/fx?from_currency=USD&to_currency=EUR&amount=100"

# Local eval pool schema & signature checks (dry-run, no upload)
npx tsx part2/scripts/evalpool.ts submit WEATHER_FORECAST_VERIFY_GENERAL part2/eval/weather-verify-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit CVE_LOOKUP_CVSS part2/eval/cve-lookup-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit ONCHAIN_TX_LOOKUP_GENERAL part2/eval/tx-rpc-live.jsonl --dry-run
```

**Scope Notes:**
- Part 1 Flight Shield & `@SkyClaimprobot` query `PREFLIGHT (20260828)` directly (with `/engine/v1/ask` fallback). The 16 Part 2 miners are standalone `/api/miner/*` HTTP endpoints.
- Testnet / sandbox only (no mainnet funds). Runs without `.env` use labeled `FIXTURE`/`SIMULATED` modes with no fake transaction hashes.
- Draft EU261/UK261 claim letters are informational templates, not legal advice.

<details>
<summary><strong>All 34 Registered Telegraph Miners (#6764–#6779, #7808–#7817, #7897–#7904), v2 Track 2 Adapters (#3233, #3234, #3236) & 34 Eval Pool Intents</strong></summary>

| Miner ID | Slug | Mapped Intents & Devnode Status | Live Vercel Endpoint |
| :--- | :--- | :--- | :--- |
| **6764** | `skyclaim-air-storm-v1` | `AIR_QUALITY_INDEX_GENERAL` *(approved 4/4, routable)*, `STORM_ALERT_GENERAL` *(approved 3/4, routable)* — **active** | `/api/miner/air-quality`, `/api/miner/storm-alert` |
| **6765** | `skyclaim-archive-wx-v1` | `WEATHER_FORECAST_VERIFY_GENERAL` *(approved 4/4, routable)* — **active** | `/api/miner/weather-verify` |
| **6766** | `skyclaim-clinical-trials-v1` | `RESEARCH_QUERY_GENERAL` *(Active & Routable 5/5)* | `/api/miner/clinical-trials` |
| **6767** | `skyclaim-cve-nvd-osv-v1` | `CVE_LOOKUP_CVSS` *(approved 2/2)*, `VULNERABILITY_TRIAGE_GENERAL` *(Active & Routable 3/3)* | `/api/miner/cve` |
| **6768** | `skyclaim-defillama-crypto-v1` | `CRYPTO_PRICE_USD` *(Active & Routable 3/3)* | `/api/miner/crypto-price` |
| **6769** | `skyclaim-dns-ip-v1` | `DNS_RECORD_LOOKUP_GENERAL` *(3/4)*, `IP_GEOLOCATION_GENERAL` *(Active & Routable 3/4)* | `/api/miner/dns`, `/api/miner/ip-geo` |
| **6770** | `skyclaim-espn-sports-v1` | `SPORTS_SCORE_GENERAL` *(inconclusive, routable)*, `GAME_RESULT_GENERAL` *(approved 4/5)* — **active** | `/api/miner/sports` |
| **6771** | `skyclaim-evm-gas-tx-v1` | `GAS_PRICE_GENERAL` *(approved 3/5)*, `ONCHAIN_TX_LOOKUP_GENERAL` *(inconclusive, routable)* — **active** | `/api/miner/evm-gas`, `/api/miner/evm-tx` |
| **6772** | `skyclaim-faa-metar-v1` | `TRAVEL_DISRUPTION_GENERAL` *(2/3)*, `WEATHER_CHECK_TEMPERATURE` *(Active & Routable 2/2)* | `/api/miner/disruption`, `/api/miner/temperature` |
| **6773** | `skyclaim-frankfurter-fx-v1` | `FX_NOW_EUR`, `FX_NOW_CAD`, `FX_NOW_SEK`, `CURRENCY_EXCHANGE_CONVERT` *(Active & Routable)* | `/api/miner/fx` |
| **6774** | `skyclaim-gleif-corp-v1` | `CORPORATE_REGISTRY_LOOKUP_GENERAL` *(Active & Routable 4/5)* | `/api/miner/corporate` |
| **6775** | `skyclaim-onchain-rpc-v1` | `ONCHAIN_METRIC_VERIFY_GENERAL` *(inconclusive, routable)*, `WALLET_BALANCE_CHECK_GENERAL` *(approved 2/3, routable)* — **active** | `/api/miner/onchain` |
| **6776** | `skyclaim-scholar-epmc-v1` | `ACADEMIC_SEARCH_GENERAL` *(Active & Routable 5/5)*, `RESEARCH_SYNTHESIS_GENERAL` *(inconclusive, routable)* | `/api/miner/academic` |
| **6777** | `skyclaim-tls-cert-v1` | `SSL_VERIFICATION_CERT` *(Active & Routable 2/2)* | `/api/miner/ssl` |
| **6778** | `skyclaim-url-phish-v1` | `URL_SCAN_VERDICT` *(3/3)*, `URL_SAFE_GENERAL` *(Active & Routable 3/4)* | `/api/miner/url-safety` |
| **6779** | `skyclaim-worldbank-macro-v1` | `MACRO_ECONOMIC_INDICATOR_GENERAL` *(approved 3/4, routable)* — **active** | `/api/miner/macro` |
| **7808** | `skyclaim-asx-equity-v1` | `STOCK_PRICE_ASX_EQUITY` *(approved 3/3, routable)* — **active** | `/api/miner/asx-price` |
| **7809** | `skyclaim-classify-v1` | `TEXT_CLASSIFICATION_GENERAL` *(approved 5/5, routable)* — **active** | `/api/miner/classify` |
| **7810** | `skyclaim-email-sec-v1` | `EMAIL_SECURITY_GENERAL` *(approved 3/5, routable)* — **active** | `/api/miner/email-security` |
| **7811** | `skyclaim-extract-v1` | `CONTENT_EXTRACTION_GENERAL` *(approved 4/5, routable)* — **active** | `/api/miner/extract` |
| **7812** | `skyclaim-grammar-lt-v1` | `GRAMMAR_SPELL_CHECK_GENERAL` *(approved 4/5, routable)* — **active** | `/api/miner/grammar` |
| **7813** | `skyclaim-keywords-v1` | `KEYWORD_EXTRACTION_GENERAL` *(rejected 2/5)* — **rejected** | `/api/miner/keywords` |
| **7814** | `skyclaim-sentiment-v1` | `SENTIMENT_ANALYSIS_GENERAL` *(approved 4/5, routable)* — **active** | `/api/miner/sentiment` |
| **7815** | `skyclaim-tx-verify-v1` | `CRYPTO_TRANSFER_VERIFY_GENERAL` *(approved 3/4, routable)* — **active** | `/api/miner/tx-verify` |
| **7816** | `skyclaim-us-equity-v1` | `STOCK_PRICE_US_EQUITY` *(approved 1/1, routable)* — **active** | `/api/miner/stock-price` |
| **7817** | `skyclaim-xchain-state-v1` | `CROSS_CHAIN_STATE_VERIFY_GENERAL` *(approved 4/5)* — **pending activation** | `/api/miner/cross-chain-verify` |
| **7897** | `skyclaim-defi-tvl-v1` | `TVL_LOOKUP_GENERAL` *(approved 4/5, routable)* — **active** | `/api/miner/defi-tvl` |
| **7898** | `skyclaim-defi-yield-v1` | `CRYPTO_YIELD_RATE_GENERAL` *(approved 4/5, routable)* — **active** | `/api/miner/defi-yield` |
| **7899** | `skyclaim-endpoint-probe-v1` | `SERVER_UPTIME_MONITOR_GENERAL` *(rejected 1/5)* — **rejected** | `/api/miner/endpoint-probe` |
| **7900** | `skyclaim-route-eta-v1` | `ROUTE_ETA_GENERAL` *(approved 3/5, routable)* — **active** | `/api/miner/route-eta` |
| **7901** | `skyclaim-sec-edgar-v1` | `REGULATORY_FILING_MONITOR_GENERAL` *(rejected 2/5)* — **rejected** | `/api/miner/sec-edgar` |
| **7902** | `skyclaim-stable-reserve-v1` | `ASSET_RESERVE_ATTESTATION_GENERAL` *(approved 5/5, routable)* — **active** | `/api/miner/stable-reserve` |
| **7903** | `skyclaim-token-supply-v1` | `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` *(approved 4/5, routable)* — **active** | `/api/miner/token-supply` |
| **7904** | `skyclaim-wx-forecast-v1` | `WEATHER_FORECAST_GENERAL` *(queued #30)* — **pending** | `/api/miner/weather-forecast` |

**Track 2 Evaluator Adapters (`#3233`, `#3234`, `#3236` — fresh ultra-gentle `r=4, lr=1.5e-5, ep=1` ABI 4 v2 set, `pending` eval; prior `#2471`–`#2474` and `#2181`–`#2183` rejected & withdrawn; old `#2125`–`#2130` deregistered):**
- **`#3233`** `PLAGIARISM_DETECTION` (`32/32` held-out, 50/50 JSON/prose format leakage fixed; vs `#2524` `0.7931`) · [`0xeb6791ae...`](https://sepolia.etherscan.io/tx/0xeb6791aec1896dce3e80e1a4cbac9fde64aa3a6f0039ece20925eb9537967b84)
- **`#3234`** `AIR_QUALITY_INDEX` (`32/32` held-out, exact 2024 US EPA PM2.5 breakpoints; vs `#1133` `0.8000`) · [`0x9cc71997...`](https://sepolia.etherscan.io/tx/0x9cc719971d055066a75a598411315fc5e53d2eefd0da2f755ccbc17d030b1f0d)
- **`#3236`** `CODE_GENERATION` (`34/40` held-out, zero overfitting; vs `#2864` `0.8333`) · [`0xc0222ce6...`](https://sepolia.etherscan.io/tx/0xc0222ce6f61ff9cd1b83564293fb65f491df9b6d2d05d7ecae85b5e6da8413a4)

**Eval Pool (561 qualifying = 556 eligible + 5 admitted, out of 974 uploaded across 34 intents as of 2026-12-27):** `ACADEMIC_SEARCH_GENERAL`, `AIR_QUALITY_INDEX_GENERAL`, `CONTRACT_OBLIGATION_AUDIT_GENERAL`, `CORPORATE_REGISTRY_LOOKUP_GENERAL`, `CROSS_CHAIN_STATE_VERIFY_GENERAL`, `CRYPTO_PRICE_USD`, `CURRENCY_EXCHANGE_CONVERT`, `CVE_LOOKUP_CVSS`, `DNS_RECORD_LOOKUP_GENERAL`, `ENTITY_EXTRACTION_GENERAL`, `FX_NOW_CAD`, `FX_NOW_EUR`, `FX_NOW_SEK`, `GAME_RESULT_GENERAL`, `GAS_PRICE_GENERAL`, `IP_GEOLOCATION_GENERAL`, `MACRO_ECONOMIC_INDICATOR_GENERAL`, `ONCHAIN_METRIC_VERIFY_GENERAL`, `ONCHAIN_TX_LOOKUP_GENERAL`, `REGULATORY_FILING_MONITOR_GENERAL`, `RESEARCH_QUERY_GENERAL`, `RESEARCH_SYNTHESIS_GENERAL`, `SPORTS_SCORE_GENERAL`, `SSL_VERIFICATION_CERT`, `STORM_ALERT_GENERAL`, `THREAT_INTELLIGENCE_INDICATOR`, `TRAVEL_DISRUPTION_GENERAL`, `URL_SAFE_GENERAL`, `URL_SCAN_VERDICT`, `VULNERABILITY_TRIAGE_GENERAL`, `WALLET_BALANCE_CHECK_GENERAL`, `WEATHER_CHECK_TEMPERATURE`, `WEATHER_FORECAST_GENERAL`, `WEATHER_FORECAST_VERIFY_GENERAL`.

</details>

---

### Part 1 Consumer Flight Disruption Shield · Track 03: Apps & Agents (Mission 15: Consumer Automation)

[**Tutorial**](TUTORIAL.md) · [**Tester Log**](INDEPENDENT_TESTERS.md)

> **SkyClaim captures purchased weather and airspace evidence at the moment a flight delay occurs, then holds it for the statutory compensation claim.**
> 
> When transatlantic flights are delayed, airlines routinely allege "extraordinary weather circumstances" or air traffic control restrictions to deny EU261/UK261 claims. Passengers rarely have proof either way, and historical weather records are difficult to obtain months later.
> 
> SkyClaim queries Telegraph Protocol directly for **`PREFLIGHT` (`20260828`)** via `/miner-dispatcher/v1/20260828/travel-disruption` (live FAA National Airspace System status, `$0.01` testnet USDC on Base Sepolia or Solana Devnet, falling back to `/engine/v1/ask` if unavailable) and splits the web evidence into two labeled blocks in every receipt (while the Telegram bot `@SkyClaimprobot` outputs **Telegraph Protocol evidence only**):
> 1. **Purchased from Telegraph (`[miner name] [id]`):** the miner's exact unedited returned text.
> 2. **Station METAR Cross-Check (`aviationweather.gov`):** the independent station METAR line.
>
> **Honesty & Reliability Finding:** Earlier testing via `/engine/v1/ask` routed to `ChainSight (302)`, which gave three different answers for JFK in one morning (disrupted with heavy rain, unable to determine, then on time). A model without live feeds isn't independent evidence. The hard data in SkyClaim is the station METAR (`aviationweather.gov`), live FAA NAS status from `PREFLIGHT (20260828)`, and the Conflict/Abstain/Hazard guardrails: if a miner answer conflicts with a clear METAR, omits the structured `disrupted` field, or claims no disruption while the METAR shows gusts >= 25 kt, precipitation, low ceiling/visibility, `PRESFR`, or thunderstorm, SkyClaim fails closed rather than trusting the prose.
> 
> Each query costs **$0.01 in testnet USDC** paid over HTTP 402 (`x402`), settled on **Base Sepolia** (primary evidenced rail) or **Solana Devnet** (native SVM x402 payment rail).

<p align="center">
  <img src="public/screenshots/flight-shield-hero.png" alt="SkyClaim Flight Shield — Dual-Rail Flight Lookup & Benchmark Cases" width="100%">
</p>

<p align="center">
  <img src="public/screenshots/flight-shield-verdict.png" alt="SkyClaim Boarding Pass — Statutory Verdict & Cryptographic Proof" width="100%">
</p>

---

## ⏱️ 90-Second Human Judge Quickstart (Zero-Config)

SkyClaim boots cleanly in a sterile container with **no `.env` file required**:

```bash
# 1. Install dependencies
npm install

# 2. Run the deterministic test suite (100% green, 0 gas required)
npm test

# 3. Test real on-chain x402 purchase settled on Base Sepolia ($0.01 USDC)
npm run purchase:live

# 4. Test native Solana Devnet SVM x402 inference ($0.01 Devnet USDC)
npm run purchase:consumer-solana

# 5. Run the live evidence & explorer audit
npm run test:audit

# 6. Test multi-surface Telegram mobile bot simulator
npm run bot:sim

# 7. Build optimized production bundle & boot web cockpit
npm run build && npm start
```

### Review Surface 1: Web Interface (http://localhost:3000)
- **Flight Shield:** Click the **Base Sepolia** or **Solana Devnet** toggle. Review 3 one-click acceptance cases:
  - **`BA178`** (Eligible £260–£520 UK261 statutory claim, contemporaneous clear weather verified)
  - **`DL401`** (Ineligible ex-USA departure on Delta non-EU operating metal under Art. 3(1)(b), $0 spent)
  - **`AF112`** (Adverse weather defense, generates an informational contested claim template)
- **Public Disruption Ledger:** View completed on-chain receipts with verified transaction links on BaseScan and Solscan.

### Review Surface 2: Telegram Bot Simulator
```bash
# Instant zero-config terminal simulation
npm run bot:sim

# Or run live bot (requires TELEGRAM_BOT_TOKEN)
npm run bot
```

---

## 🔍 How It Works: Evidentiary Boundaries & The Fail-Closed Rule

SkyClaim strictly enforces honest data boundaries. No preset or simulated mode ever fabricates fake receipts or on-chain transaction hashes:

| Badge | Data Origin | Miner ID & Tx Links | Cost | Meaning & Handling |
| :--- | :--- | :--- | :--- | :--- |
| **`LIVE`** | Live node purchase (`/miner-dispatcher/v1/20260828/travel-disruption` or `/engine/v1/ask`) | **Displayed** (Real BaseScan / Solscan explorer links) | **$0.01 USDC** | Real on-chain x402 purchase settled via EIP-712 (Base) or SVM (Solana). |
| **`SIMULATED`** | Free-input query when no credentials configured | **None** (No fake hashes) | **$0.00** | Explicit notice: *"Simulated baseline corridor report for zero-config evaluation."* |
| **`FIXTURE`** | Deterministic acceptance benchmark vectors | **None** (No simulated receipts) | **$0.00** | Pre-configured test vectors for instant zero-config reviewer verification. |

### Core Rules & Limits:
1. **Testnet Only:** All live purchases settle on **Base Sepolia** and **Solana Devnet** using testnet USDC ($0.01 per live query). No mainnet funds are used.
2. **Current US Conditions Only ($0 Spent on Past Dates or Non-US Hubs):** Live Telegraph miners index active, contemporaneous US airspace and weather conditions only. Past dates or non-US departure airports fail closed to `INSUFFICIENT_EVIDENCE` before payment (**$0.00** spent).
3. **Delay Time Entered by the User:** SkyClaim audits whether an airline's extraordinary-circumstances weather defense holds up against contemporaneous observations. Flight delay duration (e.g., `3h 42m`) is entered by the user or provided by test fixtures — SkyClaim does not run an ADS-B flight tracker.
4. **Not Legal Advice:** Statutory assessments and contested claim drafts are informational templates only and do not constitute legal advice.
5. **Split Evidence Blocks & Direct Miner Targeting:** SkyClaim pins **`PREFLIGHT (20260828)`** directly (`/miner-dispatcher/v1/20260828/travel-disruption`, keeping routed `/engine/v1/ask` as fallback). On the web app, the miner and its exact output are shown under **Purchased from Telegraph (`[miner name] [id]`)**, paired separately with **Station METAR Cross-Check (`aviationweather.gov`)**; the Telegram bot (`@SkyClaimprobot`) displays **Telegraph Protocol evidence only**.
6. **Airport-Only Queries Show Evidence Summary Only:** Entering an airport code without a flight code and delay (e.g., `JFK`) returns the two labeled evidence blocks (plus timestamp, miner, and receipt) without statutory eligibility or compensation ranges.
7. **Operating Metal Jurisdiction (Art. 3(1)(b)):** Ex-US departures are covered under EU261/UK261 only if operated by an EU or UK carrier. Non-EU metal ex-USA (e.g., `DL401`) is blocked before payment (**$0.00** spent).
8. **UK261 Statutory Precision:** Long-haul flights (>3,500 km) on UK carriers carry a £260 – £520 statutory range (50% reduction under Art. 7(2)(c) for 3h–4h arrival delays).

---

## 🎯 Reviewer Acceptance Cases (Flight Shield)

Reviewers can verify all 3 benchmark cases in 1-click on the web UI or via `npm test`:

1. **CASE 1: CLEAN DELAY UNDER UK261 (Hypothetical `BA178` JFK → LHR)**
   - Route & Operating Carrier: New York JFK → London LHR (5,550 km) · Operating metal: **British Airways** (UK carrier)
   - Arrival Delay: 3h 42m at destination (Flight data: `FIXTURE`, exceeds 3h statutory threshold)
   - Weather Telemetry: Clear departure corridor at JFK (`FIXTURE`, no adverse weather in contemporaneous METAR)
   - Statutory Verdict: **`ELIGIBLE_FOR_CLAIM`** (£260 – £520 statutory range, draft template ready)
   - Badge: **`FIXTURE`**

2. **CASE 2: NON-EU OPERATING METAL EXCLUSION (Hypothetical `DL401` JFK → CDG)**
   - Route & Carriers: New York JFK → Paris CDG (5,835 km) · Marketing: Air France / Delta · Operating metal: **Delta Air Lines**
   - Operating Metal Rule: Under EU261 Art. 3(1)(b), flights departing third countries (USA) are only covered if operated by an EU Community carrier. Delta operating metal is excluded regardless of codeshare.
   - Statutory Verdict: **`INELIGIBLE`** (€0 eligible compensation, $0 spent, telemetry bypassed)
   - Badge: **`FIXTURE`**

3. **CASE 3: ADVERSE WEATHER DEFENSE (Hypothetical `AF112` ORD → CDG)**
   - Route & Operating Carrier: Chicago ORD → Paris CDG (6,670 km) · Operating metal: **Air France** (EU carrier)
   - Arrival Delay: 4h 10m at destination · Severe blizzard alert at Chicago ORD departure hub (`FIXTURE`)
   - Statutory Verdict: **`FAIL_CLOSED_WEATHER`** (Warning badge: `CONTESTED WEATHER DEFENSE`)
   - Outcome: Generates a specialized informational Contested Claim Template requesting carrier proof of reasonable measures taken.
   - Badge: **`FIXTURE`**

---

## 🏆 Protocol Receipt Box & Verified On-Chain Transactions

SkyClaim operates against live Telegraph Protocol smart contracts and decentralized node rails. Primary examples below buy timestamped FAA NAS status directly from **`PREFLIGHT (20260828)`** on both Base Sepolia and Solana Devnet; the 10 earlier routed `/engine/v1/ask` purchases (`ChainSight 302`) are preserved below with full transparency (full log in [`evidence/live-test-log.md`](evidence/live-test-log.md)):

> **Reliability & Verdict-Safety Note:** Follow-up testing showed that earlier routed `/engine/v1/ask` calls went to `ChainSight (302)`, whose `disrupted` flag is unreliable (e.g., reporting `disrupted: true` next to clear `10SM` `VFR` METARs, and returning `"Unable to determine"` with `disrupted: null` 10 seconds later). SkyClaim now pins `PREFLIGHT (20260828)` directly (with `/engine/v1/ask` as fallback) and enforces Conflict, Abstain, and METAR-Hazard safety rules. Verdicts from those earlier routed runs are marked **miner-reported, unverified**.

| Chain / Component | Miner (Name & ID) | What Was Bought | Cost | Tx Hash / Address & Explorer Link |
| :--- | :--- | :--- | :--- | :--- |
| **Telegraph Diamond Contract** (`Base Sepolia`) | — | x402 Protocol Contract | — | [`0x5a2324...87ff8`](https://sepolia.basescan.org/address/0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8) |
| **Circle USDC** (`Base Sepolia`) | — | Settlement Asset | — | [`0x036CbD...dCF7e`](https://sepolia.basescan.org/token/0x036CbD53842c5426634e7929541eC2318f3dCF7e) |
| **Base Sepolia (x402)** | `PREFLIGHT` (`20260828`) | **PREFLIGHT, FAA status, $0.01** (`JFK` · direct) | $0.01 | [`0x77d0b7de...f3719`](https://sepolia.basescan.org/tx/0x77d0b7de07500b107370a526f1af9a7945582b9c619b51e428d5c49ea67f3719) |
| **Solana Devnet (x402 SVM)** | `PREFLIGHT` (`20260828`) | **PREFLIGHT, FAA status, $0.01** (`JFK` · direct) | $0.01 | [`4mhfq77T...KmB1A5w`](https://solscan.io/tx/4mhfq77T9jMikWV7C66o8MYKATk1Wafv27cMKoCyTJbcGQf3TcbFx46nFgMSkTxP1WKXq4md9oxyMvwR7KmB1A5w?cluster=devnet) |
| **Base Sepolia (x402)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `JFK` *(routed, miner-reported, unverified)* | $0.01 | [`0xa04824dc...563f81`](https://sepolia.basescan.org/tx/0xa04824dc5df74d40ad7c4ba6581da21a05a81a1637e799886a1f3ab069563f81) |
| **Base Sepolia (x402)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `ATL` *(routed, miner-reported, unverified)* | $0.01 | [`0x7d4f8734...b8473d`](https://sepolia.basescan.org/tx/0x7d4f8734f2d72de61e1cc8caef2f4e52f4887e52608d1c99cf15c64fb7b8473d) |
| **Base Sepolia (x402)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `ORD` *(routed, miner-reported, unverified)* | $0.01 | [`0xafc1cad2...9f065b`](https://sepolia.basescan.org/tx/0xafc1cad297e687c299060154c21c342c8b30c696b030c3dfaf9f154a449f065b) |
| **Base Sepolia (x402)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `LAX` *(routed, miner-reported, unverified)* | $0.01 | [`0x95e4e508...865beb`](https://sepolia.basescan.org/tx/0x95e4e508cee58ed570ab4946f855d6d6f47f4d89db359ac5b953f6d71a865beb) |
| **Base Sepolia (x402)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `DFW` *(routed, miner-reported, unverified)* | $0.01 | [`0x72ed1a8a...9ce9c7`](https://sepolia.basescan.org/tx/0x72ed1a8a1f31a4b4dae875419028e4629df1084f48d49b31dd2723008c9ce9c7) |
| **Solana Devnet (x402 SVM)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `JFK` *(routed, miner-reported, unverified)* | $0.01 | [`2x1Txbqd...6f4JPm`](https://solscan.io/tx/2x1TxbqdzbhamUQrx68Dp8acEDETPtbiS9JVMkbYXeUzRyoRW8h21i95RMusp2omwoU6KindHp9u8Pr26Z6f4JPm?cluster=devnet) |
| **Solana Devnet (x402 SVM)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `ATL` *(routed, miner-reported, unverified)* | $0.01 | [`wUTqvsBq...LtPw25qQ`](https://solscan.io/tx/wUTqvsBqWwg3fh5GBKTm83Eyh1KMkhkHY4EXjhNY83vHcg733mmjh6BGGRQ82rX47DoatEiPaNpHEjxLtPw25qQ?cluster=devnet) |
| **Solana Devnet (x402 SVM)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `ORD` *(routed, miner-reported, unverified)* | $0.01 | [`qn8cARGk...EwF4Ecct`](https://solscan.io/tx/qn8cARGkcBBEqDdyQ62NdnJG6L38ohqyUPJwoD3p9YoDtPKAoxjwWUU1e1j5C8BEXkZZuJv7sWNLtBCEwF4Ecct?cluster=devnet) |
| **Solana Devnet (x402 SVM)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `LAX` *(routed, miner-reported, unverified)* | $0.01 | [`3ePfwc7Z...oT95nStr`](https://solscan.io/tx/3ePfwc7ZzgU8jCLn4C5qUWns2EDqdbRTByzrmWLCfT9S6JPHPMTMAPWAuoc1z5kNv63CS57fVr2MR3cnoT95nStr?cluster=devnet) |
| **Solana Devnet (x402 SVM)** | `ChainSight` (`302`) | `TRAVEL_DISRUPTION_GENERAL` · `DFW` *(routed, miner-reported, unverified)* | $0.01 | [`2w8dTrwG...5nR3bTp6`](https://solscan.io/tx/2w8dTrwGY5J4BeN375ax9UzZcQgpRbpqGwwwu3KerTikZBmrbjto9izT9SSXoZPzSS963g8ZmX5PACdF5nR3bTp6?cluster=devnet) |

---

## 🏛️ Experimental Sandbox: SolSettle / SISA

> **Status:** Experimental module combining a free **GLEIF REST API** lookup (`api.gleif.org`) with deterministic simulation fixtures. No real issuer, bank, or compliance feed data is used.

- **Free GLEIF Lookup:** Queries `https://api.gleif.org/api/v1/lei-records/9845001C4070E5N07806` (Galaxy Digital Inc., status `ISSUED`).
- **Simulation Fixtures:** `Case S2` (simulated watchlist intercept) and `Case S3` (simulated discrepancy fixture) demonstrate fail-closed behavior using static test vectors only.
- **Commands:** `npm run purchase:solana` · `npm run test:solana` *(For live Solana Devnet x402 flight purchases, use `npm run purchase:consumer-solana`)*

---

## 🗺️ Focused Builder Roadmap

| Phase | Horizon | Focus | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Phase 1 (Part 1)** | **Shipped & Live** | Dual-Rail Flight Claim Demo | Core flight shield (Mission 15) on Base Sepolia + SolSettle pre-settlement assurance on Solana. Web UI + Telegram Bot (`@SkyClaimprobot`). Deterministic test vectors (`npm test`). Live GLEIF resolution. |
| **Phase 2 (Part 2)** | **Active (S2 Part 2)** | 26 Miners, 34 Eval Intents & v2 ABI 4 Adapters | **23/26 Telegraph Miners active** (`#6764`–`#6779` + `#7808`–`#7812`, `#7814`, `#7816`; `31/38` intents approved incl. `#6764` AQI `4/4` & Storm `3/4`; `#7815` queued `#13`; `#7813` `1/5`, `#7817` `2/5`), **561 qualifying eval rows (`556` `eligible` + `5` `admitted`) out of `974` uploaded** (`2026-12-27`) across 34 intents, and **3 fresh ultra-gentle v2 ABI 4 adapters** (`#3233`, `#3234`, `#3236`, `pending` eval; 15-min InstaBox keepalive enabled). |
| **Phase 3** | **Q1–Q2 2027** | B2B Travel Integrations & Flight Radar | **`miner-flight-radar`** ADS-B transponder telemetry, **Corporate Travel API** (Concur / Navan webhooks), and **Automated Escrow Claim Vault**. |

---

## 📖 Technical Documentation

- **Part 2 Submission Guide & Evidence:** [`part2/SUBMISSION_GUIDE.md`](part2/SUBMISSION_GUIDE.md) · [`part2/evidence/mcp-usage-log.md`](part2/evidence/mcp-usage-log.md) · [`part2/evidence/hackathon-submissions.json`](part2/evidence/hackathon-submissions.json) · [`part2/evidence/miner-statuses.json`](part2/evidence/miner-statuses.json) · [`part2/evidence/registered-wasm.json`](part2/evidence/registered-wasm.json)
- **Walkthrough Tutorial (Part 1):** [`TUTORIAL.md`](TUTORIAL.md) — Technical walkthrough explaining statutory flight disruption rules, Telegraph intent routing, and x402 gasless EIP-712 challenge-response payment flows on Base Sepolia.
- **Protocol Updates Log:** [`UPDATES.md`](UPDATES.md) — Technical changelog documenting project milestones from initial architecture to live x402 node and Solana integration.
- **Part 1 Submission Archive:** [`SUBMISSION.md`](SUBMISSION.md) · [`SUBMISSION_NOTES.md`](SUBMISSION_NOTES.md) — Part 1 Track 03 / Mission 15 submission dossier (for Part 2 Tracks 1–3, see [`part2/SUBMISSION_GUIDE.md`](part2/SUBMISSION_GUIDE.md)).
