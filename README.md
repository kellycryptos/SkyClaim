<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-horizontal-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="public/logo-horizontal-light.png">
    <img alt="SkyClaim" src="public/logo-horizontal-dark.png" width="560">
  </picture>
</p>

# SkyClaim · Telegraph Season II Part 2 (Miners, Eval Pool & Adapters) & Part 1 Flight Claim Demo
### Telegraph Protocol Season II · Part 2 Submission (16 Registered Miners, 31 Eval Intents, 3 WASM Adapters, 50 Anjoman Entries)

[**Live Web App & Miner APIs**](https://skyclaimpro.vercel.app) · [**Health & Part 2 Status API**](https://skyclaimpro.vercel.app/api/health) · [**Part 2 Submission Guide**](part2/SUBMISSION_GUIDE.md) · [**Telegram Bot (`@SkyClaimprobot`)**](https://t.me/SkyClaimprobot) · [**3-Minute Demo Video**](https://x.com/kellycryptos/status/2127290312879952237)

> **Telegraph Season II Part 2 Scope**: The core Part 2 deliverable is **16 Telegraph Miners (`#6764`–`#6779`)** backed by 20 real-data `/api/miner/*` routes on Vercel (**15 active, 1 pending (`#6770`), 0 rejected** as of 26 Dec), **31 Eval Pool intents** (including **3 hardened 30-row immutable batches uploaded 26 Dec with `0` `material_check` rejections**; `482` local pairs + `14` truth sources in `part2/eval/`), **3 Track 2 Evaluator Adapters (`#2128`–`#2130`)**, and **50 SIWE-signed HTTP 201 entries** (`16 MINER + 3 WASM + 31 EVAL`) on [Anjoman](https://www.anjoman.ai). The Part 1 consumer EU261/UK261 flight-claim web app and `@SkyClaimprobot` Telegram bot remain live as interactive demonstrations of `TRAVEL_DISRUPTION_GENERAL` + `WEATHER_CHECK_TEMPERATURE` (powered directly by `PREFLIGHT 20260828`, not the 16 new Part 2 miners).

### Judge & AI Agent Fast-Path (Everything Important in One Place)

**Read these 1-page briefs first:**
- **Track 3 Eval Pool Brief:** [`part2/docs/EVAL_BRIEF.md`](part2/docs/EVAL_BRIEF.md) — top 3 hardened immutable intents, SHA256s, devnode `material_check` verdicts, verification commands, and known limits.
- **Track 1 Miners Brief:** [`part2/docs/MINERS_BRIEF.md`](part2/docs/MINERS_BRIEF.md) — top 3 active miners (`#6768`, `#6767`, `#6772`) + `#6773`, live stress-test results on messy inputs, bugs fixed locally, and failure modes.
- **Full Submission Index:** [`part2/SUBMISSION_GUIDE.md`](part2/SUBMISSION_GUIDE.md) — Sepolia tx hashes for all 16 miners, 3 adapters, and 50 Anjoman entries.

**Honest Track Status (2026-12-26):**

| Track (Award) | Priority / Status | What Is Verified | What Still Blocks / Needs Work |
| :--- | :--- | :--- | :--- |
| **Track 3 · Eval Pool** (`$200`) | **Strongest** | **3 rebuilt 30-row immutable batches live with `0` `material_check` rejections** (`WEATHER_FORECAST_VERIFY_GENERAL`: `10/16` complete, `CVE_LOOKUP_CVSS`: `13/20` complete, `ONCHAIN_TX_LOOKUP_GENERAL`: `10/16` complete; `0` near-dups, balanced negatives). | Older 28 intent files in `part2/eval/` still use synthetic templates. One earlier `CVE-2020-1472` (`5.5`) row remains on devnode beside the fixed `10.0` row. All rows carry `source_kind: "synthetic"`. |
| **Track 1 · Miners** (`$250`) | **Strong** | `15/16` active & routable (`0` rejected). Live 30-query stress test passed cleanly on `#6768` (`crypto-price`, `<1s`), `#6767` (`cve`, `<1s`), and `#6772` (`temperature` fuzzy-matches `Lndn`). | 3 local fixes (`CVE-2020-1472` Primary `10.0`, non-US `LHR` `422` + FAA cache, `FX` `ZZZ` `404`) **pending Vercel deploy**. Needs outside user traffic. `#6770` still pending. |
| **Track 4 · Security** (`$150`) | **Separate channel** | Private GitHub advisory submitted (workspace is local/gitignored, not in this repo). | Low severity rating; depends on rival reports. |
| **Track 2 · Adapters** (`$250`) | **Deprioritized** | `#2128`–`#2130` registered on Sepolia + Docker hosting configs ready (`part2/adapter-kit/`). | Benchmark showed no gain over base model yet; tunnel offline / awaiting persistent deploy. |

**Key Identifiers (For Automated Checks & AI Agents):**
- **Wallet (Sepolia / Base Sepolia / Anjoman SIWE):** `0x5392fa51f3A62A10Eba58f11a477d457fc81575c`
- **Anjoman User ID:** `b3e18164-3d7b-4d24-b8c5-5a45ca281091`
- **Sepolia Registry Diamond (Part 2):** `0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b`
- **Base Sepolia Diamond (Part 1 x402):** `0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8`
- **Base Sepolia Circle USDC:** `0x036CbD53842c5426634e7929541eC2318f3dCF7e`
- **Telegraph Devnode:** `https://devnode.telegraphprotocol.com`
- **Live App & Health API:** `https://skyclaimpro.vercel.app` · `https://skyclaimpro.vercel.app/api/health`
- **Telegram Bot:** `@SkyClaimprobot` (`https://t.me/SkyClaimprobot`)
- **Miner YAMLs (16 files):** [`public/miners/`](public/miners/) · Validator: `npx tsx part2/scripts/validate-yamls.ts`
- **Evidence JSONs:** [`registered-miners.json`](part2/evidence/registered-miners.json) · [`miner-statuses.json`](part2/evidence/miner-statuses.json) · [`hackathon-submissions.json`](part2/evidence/hackathon-submissions.json) · [`registered-wasm.json`](part2/evidence/registered-wasm.json) · [`adapter-baseline-benchmark.json`](part2/evidence/adapter-baseline-benchmark.json) · [`mcp-usage-log.md`](part2/evidence/mcp-usage-log.md)

**Verify Everything in 60 Seconds:**
```bash
# Zero-env local checks (type-check, 19 SkyClaim tests, 5 Solana tests, 16 YAML schemas)
npm install && npx tsc --noEmit && npm test && npx tsx part2/scripts/validate-yamls.ts

# Live top-3 miner smoke tests (no API keys or wallet required)
curl -s "https://skyclaimpro.vercel.app/api/miner/crypto-price?asset=BTC"
curl -s "https://skyclaimpro.vercel.app/api/miner/cve?cve_id=CVE-2024-3094"
curl -s "https://skyclaimpro.vercel.app/api/miner/disruption?route_or_flight=JFK"

# Check eval pool row schemas & signatures locally (dry-run, no upload)
npx tsx part2/scripts/evalpool.ts submit WEATHER_FORECAST_VERIFY_GENERAL part2/eval/weather-verify-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit CVE_LOOKUP_CVSS part2/eval/cve-lookup-live.jsonl --dry-run
npx tsx part2/scripts/evalpool.ts submit ONCHAIN_TX_LOOKUP_GENERAL part2/eval/tx-rpc-live.jsonl --dry-run
```

**Important Known Limits (Read Before Scoring):**
- **Part 1 vs Part 2 separation:** The Part 1 web flight-claim app calls `PREFLIGHT (20260828)` directly (with `/engine/v1/ask` fallback). The 16 Part 2 miners are standalone `/api/miner/*` HTTP endpoints.
- **Testnet / sandbox only:** No mainnet payments. Zero-config runs without `.env` activate labeled `FIXTURE`/`SIMULATED` modes (no fake tx hashes).
- **Local fixes pending deploy:** Fixes in [`app/api/miner/cve/route.ts`](app/api/miner/cve/route.ts), [`app/api/miner/disruption/route.ts`](app/api/miner/disruption/route.ts), and [`app/api/miner/fx/route.ts`](app/api/miner/fx/route.ts) are tested locally and need a Vercel redeploy to go live.
- **Eval provenance honesty:** All script-generated rows in `part2/eval/` are labeled `source_kind: "synthetic"` with pinned public `source_url` links so every label can be independently checked.
- **Legal disclaimer:** Draft UK261/EU261 letters are informational templates only, not legal advice.

| Part 2 Pillar | Verified State | Evidence / Link |
| :--- | :--- | :--- |
| **Registration Wallet (Sepolia)** | `0x5392fa51f3A62A10Eba58f11a477d457fc81575c` | [`part2/evidence/registered-miners.json`](part2/evidence/registered-miners.json) · [`part2/SUBMISSION_GUIDE.md`](part2/SUBMISSION_GUIDE.md) |
| **Track 1 — Registered Miners** | **16 Miners (`6764`–`6779`)** across **28 intent bindings** (`15` active, `1` pending [`#6770`], `0` rejected as of 26 Dec) | [`part2/evidence/miner-statuses.json`](part2/evidence/miner-statuses.json) · [`public/miners/`](public/miners/) |
| **Track 2 — Evaluator Adapters** | **3 Adapters (`2128`–`2130`)** (`TRAVEL_DISRUPTION`, `ENTITY_EXTRACTION`, `CONTRACT_OBLIGATION_AUDIT`) with non-leaky held-out splits, baseline benchmark, and persistent hosting kit | [`part2/evidence/registered-wasm.json`](part2/evidence/registered-wasm.json) · [`part2/evidence/adapter-baseline-benchmark.json`](part2/evidence/adapter-baseline-benchmark.json) |
| **Track 3 — Eval Pool Coverage** | **482 local pairs + 14 truth sources** (`part2/eval/`, incl. 3 hardened 30-row batches uploaded 26 Dec with `0` rejections) · **459 prior qualifying rows** across 31 intents on `devnode` (prior to 26 Dec 91-row upload) | [`part2/eval/`](part2/eval/) · [`part2/docs/EVAL_BRIEF.md`](part2/docs/EVAL_BRIEF.md) · [`part2/scripts/evalpool.ts`](part2/scripts/evalpool.ts) |
| **Anjoman & GitHub Missions** | **50 SIWE-signed HTTP 201 entries** (`16` MINER + `3` WASM + `31` EVAL) · **18/18** Mission Issues (`/claim` & `/submit` on `#189`–`#203`, `#266`–`#268`) | [`part2/evidence/hackathon-submissions.json`](part2/evidence/hackathon-submissions.json) · [`part2/evidence/mcp-usage-log.md`](part2/evidence/mcp-usage-log.md) |
| **Live Miner APIs & Health** | 20 `/api/miner/*` routes (`20/20` local pass) + `/api/health` + 16 YAML specs (`16/16` valid) | [`https://skyclaimpro.vercel.app/api/health`](https://skyclaimpro.vercel.app/api/health) |
| **Telegram Demo Bot** | `@SkyClaimprobot` (`/start`, `/miners`, `/receipts`, `/rights`, flight lookup) | [`https://t.me/SkyClaimprobot`](https://t.me/SkyClaimprobot) · [`lib/telegram-bot.ts`](lib/telegram-bot.ts) |

<details>
<summary><strong>All 16 Registered Telegraph Miners (#6764–#6779), 3 Track 2 Adapters (#2128–#2130) & 31 Eval Pool Intents</strong></summary>

| Miner ID | Slug | Mapped Intents & Devnode Status | Live Vercel Endpoint |
| :--- | :--- | :--- | :--- |
| **6764** | `skyclaim-air-storm-v1` | `AIR_QUALITY_INDEX_GENERAL` *(queued, routable)*, `STORM_ALERT_GENERAL` *(queued, routable)* — **active** | `/api/miner/air-quality`, `/api/miner/storm-alert` |
| **6765** | `skyclaim-archive-wx-v1` | `WEATHER_FORECAST_VERIFY_GENERAL` *(queued, routable)* — **active** | `/api/miner/weather-verify` |
| **6766** | `skyclaim-clinical-trials-v1` | `RESEARCH_QUERY_GENERAL` *(Active & Routable 5/5)* | `/api/miner/clinical-trials` |
| **6767** | `skyclaim-cve-nvd-osv-v1` | `CVE_LOOKUP_CVSS` *(approved 2/2)*, `VULNERABILITY_TRIAGE_GENERAL` *(Active & Routable 3/3)* | `/api/miner/cve` |
| **6768** | `skyclaim-defillama-crypto-v1` | `CRYPTO_PRICE_USD` *(Active & Routable 3/3)* | `/api/miner/crypto-price` |
| **6769** | `skyclaim-dns-ip-v1` | `DNS_RECORD_LOOKUP_GENERAL` *(3/4)*, `IP_GEOLOCATION_GENERAL` *(Active & Routable 3/4)* | `/api/miner/dns`, `/api/miner/ip-geo` |
| **6770** | `skyclaim-espn-sports-v1` | `SPORTS_SCORE_GENERAL` *(queued)*, `GAME_RESULT_GENERAL` *(queued)* — **pending** *(not routable)* | `/api/miner/sports` |
| **6771** | `skyclaim-evm-gas-tx-v1` | `GAS_PRICE_GENERAL` *(approved 3/5)*, `ONCHAIN_TX_LOOKUP_GENERAL` *(inconclusive, routable)* — **active** | `/api/miner/evm-gas`, `/api/miner/evm-tx` |
| **6772** | `skyclaim-faa-metar-v1` | `TRAVEL_DISRUPTION_GENERAL` *(2/3)*, `WEATHER_CHECK_TEMPERATURE` *(Active & Routable 2/2)* | `/api/miner/disruption`, `/api/miner/temperature` |
| **6773** | `skyclaim-frankfurter-fx-v1` | `FX_NOW_EUR`, `FX_NOW_CAD`, `FX_NOW_SEK`, `CURRENCY_EXCHANGE_CONVERT` *(Active & Routable)* | `/api/miner/fx` |
| **6774** | `skyclaim-gleif-corp-v1` | `CORPORATE_REGISTRY_LOOKUP_GENERAL` *(Active & Routable 4/5)* | `/api/miner/corporate` |
| **6775** | `skyclaim-onchain-rpc-v1` | `ONCHAIN_METRIC_VERIFY_GENERAL` *(queued, routable)*, `WALLET_BALANCE_CHECK_GENERAL` *(queued, routable)* — **active** | `/api/miner/onchain` |
| **6776** | `skyclaim-scholar-epmc-v1` | `ACADEMIC_SEARCH_GENERAL` *(Active & Routable 5/5)*, `RESEARCH_SYNTHESIS_GENERAL` *(inconclusive, routable)* | `/api/miner/academic` |
| **6777** | `skyclaim-tls-cert-v1` | `SSL_VERIFICATION_CERT` *(Active & Routable 2/2)* | `/api/miner/ssl` |
| **6778** | `skyclaim-url-phish-v1` | `URL_SCAN_VERDICT` *(3/3)*, `URL_SAFE_GENERAL` *(Active & Routable 3/4)* | `/api/miner/url-safety` |
| **6779** | `skyclaim-worldbank-macro-v1` | `MACRO_ECONOMIC_INDICATOR_GENERAL` *(approved 3/4, routable)* — **active** | `/api/miner/macro` |

**Track 2 Evaluator Adapters (`#2128`–`#2130`, Sepolia registered & Anjoman submitted; awaiting next epoch & persistent deploy):**
- Registered set: `2128` `TRAVEL_DISRUPTION` · `2129` `ENTITY_EXTRACTION` · `2130` `CONTRACT_OBLIGATION_AUDIT` ([`part2/adapters/`](part2/adapters/) · [registered-wasm.json](part2/evidence/registered-wasm.json) · [adapter-baseline-benchmark.json](part2/evidence/adapter-baseline-benchmark.json))
- *(Withdrawn/deregistered duplicate test IDs: `2125`–`2127`.)*

**Eval Pool (459 qualifying eval rows as of 26 Dec — 446 eligible + 13 admitted, 709 uploaded across 31 intents):** `ACADEMIC_SEARCH_GENERAL`, `AIR_QUALITY_INDEX_GENERAL`, `CONTRACT_OBLIGATION_AUDIT_GENERAL`, `CORPORATE_REGISTRY_LOOKUP_GENERAL`, `CRYPTO_PRICE_USD`, `CURRENCY_EXCHANGE_CONVERT`, `CVE_LOOKUP_CVSS`, `DNS_RECORD_LOOKUP_GENERAL`, `ENTITY_EXTRACTION_GENERAL`, `FX_NOW_CAD`, `FX_NOW_EUR`, `FX_NOW_SEK`, `GAME_RESULT_GENERAL`, `GAS_PRICE_GENERAL`, `IP_GEOLOCATION_GENERAL`, `MACRO_ECONOMIC_INDICATOR_GENERAL`, `ONCHAIN_METRIC_VERIFY_GENERAL`, `ONCHAIN_TX_LOOKUP_GENERAL`, `RESEARCH_QUERY_GENERAL`, `RESEARCH_SYNTHESIS_GENERAL`, `SPORTS_SCORE_GENERAL`, `SSL_VERIFICATION_CERT`, `STORM_ALERT_GENERAL`, `TRAVEL_DISRUPTION_GENERAL`, `URL_SAFE_GENERAL`, `URL_SCAN_VERDICT`, `VULNERABILITY_TRIAGE_GENERAL`, `WALLET_BALANCE_CHECK_GENERAL`, `WEATHER_CHECK_TEMPERATURE`, `WEATHER_FORECAST_GENERAL`, `WEATHER_FORECAST_VERIFY_GENERAL`.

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
| **Phase 2 (Part 2)** | **Shipped (S2 Part 2)** | 16 Miners, 31 Eval Intents & 3 Adapters | **16 Telegraph Miners (`#6764`–`#6779`)** (`15` active, `1` pending [`#6770`], `0` rejected as of 26 Dec), **459 qualifying eval rows as of 26 Dec** across 31 intents, and **3 Track 2 LoRA Evaluator Adapters** (`#2128`–`#2130`). |
| **Phase 3** | **Q1–Q2 2027** | B2B Travel Integrations & Flight Radar | **`miner-flight-radar`** ADS-B transponder telemetry, **Corporate Travel API** (Concur / Navan webhooks), and **Automated Escrow Claim Vault**. |

---

## 📖 Technical Documentation

- **Part 2 Submission Guide & Evidence:** [`part2/SUBMISSION_GUIDE.md`](part2/SUBMISSION_GUIDE.md) · [`part2/evidence/mcp-usage-log.md`](part2/evidence/mcp-usage-log.md) · [`part2/evidence/hackathon-submissions.json`](part2/evidence/hackathon-submissions.json) · [`part2/evidence/miner-statuses.json`](part2/evidence/miner-statuses.json) · [`part2/evidence/registered-wasm.json`](part2/evidence/registered-wasm.json)
- **Walkthrough Tutorial (Part 1):** [`TUTORIAL.md`](TUTORIAL.md) — Technical walkthrough explaining statutory flight disruption rules, Telegraph intent routing, and x402 gasless EIP-712 challenge-response payment flows on Base Sepolia.
- **Protocol Updates Log:** [`UPDATES.md`](UPDATES.md) — Technical changelog documenting project milestones from initial architecture to live x402 node and Solana integration.
- **Part 1 Submission Archive:** [`SUBMISSION.md`](SUBMISSION.md) · [`SUBMISSION_NOTES.md`](SUBMISSION_NOTES.md) — Part 1 Track 03 / Mission 15 submission dossier (for Part 2 Tracks 1–3, see [`part2/SUBMISSION_GUIDE.md`](part2/SUBMISSION_GUIDE.md)).
