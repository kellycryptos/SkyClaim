<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-horizontal-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="public/logo-horizontal-light.png">
    <img alt="SkyClaim" src="public/logo-horizontal-dark.png" width="560">
  </picture>
</p>

# SkyClaim · Autonomous Flight Disruption Shield
### Telegraph Protocol Season II · Track 03: Apps & Agents (Mission 15: Consumer Automation)

[**Live Web App**](https://skyclaimpro.vercel.app) · [**3-Minute Demo Video**](https://x.com/kellycryptos/status/2127290312879952237) · [**Telegram Bot**](https://t.me/SkyClaimprobot) · [**Tutorial**](TUTORIAL.md) · [**Tester Log**](INDEPENDENT_TESTERS.md)

> **SkyClaim captures purchased weather and airspace evidence at the moment a flight delay occurs, then holds it for the statutory compensation claim.**
> 
> When transatlantic flights are delayed, airlines routinely allege "extraordinary weather circumstances" or air traffic control restrictions to deny EU261/UK261 claims. Passengers rarely have proof either way, and historical weather records are difficult to obtain months later.
> 
> SkyClaim queries decentralized Telegraph Protocol miners at the exact moment of disruption to secure immutable, on-chain evidence:
> - **FAA Airspace & Ground Delays** from miner **`PREFLIGHT`** (ID: `20260828`, intent `TRAVEL_DISRUPTION_GENERAL`)
> - **Contemporaneous Airport METAR Observations** from miner **`TxLens`** (ID: `9002`, intent `TRAVEL_TRANSIT_LOCK_GENERAL`)
> 
> Each query costs **$0.01 in testnet USDC** paid over HTTP 402 (`x402`), settled on **Base Sepolia** (primary evidenced rail) or **Solana Devnet** (native SVM x402 payment rail).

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
| **`LIVE`** | Live node purchase (`/engine/v1/ask`) | **Displayed** (Real BaseScan / Solscan explorer links) | **$0.01 USDC** | Real on-chain x402 purchase settled via EIP-712 (Base) or SVM (Solana). |
| **`SIMULATED`** | Free-input query when no credentials configured | **None** (No fake hashes) | **$0.00** | Explicit notice: *"Simulated baseline corridor report for zero-config evaluation."* |
| **`FIXTURE`** | Deterministic acceptance benchmark vectors | **None** (No simulated receipts) | **$0.00** | Pre-configured test vectors for instant zero-config reviewer verification. |

### Core Rules & Limits:
1. **Contemporaneous METAR Observations:** Extracted from Telegraph miner `TxLens`. The miner's own answer field indicates that private booking locks are unverified (since booking time limits are proprietary airline PNR data); SkyClaim extracts and uses only the METAR station observations.
2. **FAA Airspace Restrictions:** Extracted from Telegraph miner `PREFLIGHT`, querying the FAA National Airspace System in real time for ground stops, GDP programs, and arrival/departure delay averages.
3. **Secondary Reference Feed:** Open disclosure: `aviationweather.gov/api/data/metar` is queried as an independent reference station feed to verify consensus (`CONSISTENT` vs `DISCREPANCY`).
4. **Delay Verification Scope:** SkyClaim audits whether an airline's *extraordinary circumstances / weather defense* holds up against contemporaneous station observations. The flight delay duration itself (e.g. 3h 42m arrival delay) is provided by passenger input, airline schedule status, or test fixtures — SkyClaim does not run a proprietary ADS-B flight tracker.
5. **The Fail-Closed Rule ($0 Spent on Past Dates):** Live Telegraph miners index active, current conditions only. When a user queries a flight date in the past or an unindexed non-US departure airport, SkyClaim blocks the query **before payment**, spending **$0.00** and returning `INSUFFICIENT_EVIDENCE` rather than guessing or fabricating historical weather.
6. **Operating Metal Jurisdiction (Art. 3(1)(b)):** Under CJEU Case C-502/18 (*České aerolinie*), flights departing third countries (USA) are only covered under EU261 if operated by an EU Community carrier (or UK carrier under UK261). Ex-US flights on US metal (Delta, American, United) are ineligible regardless of codeshare ticketing. SkyClaim skips telemetry purchases for non-EU metal ex-USA ($0 spent).
7. **UK261 Statutory Precision:** For long-haul flights (>3,500 km), standard UK261 compensation is **£520**. If the carrier offers alternative routing and arrival delay is between 3 and 4 hours, statutory compensation is reduced by 50% under Article 7(2)(c) to **£260** (the £260 – £520 statutory range for UK carriers like British Airways).
8. **Contested Claim Template (Informational Template, Not Legal Advice):** For severe weather conditions (Case 3), SkyClaim generates an informational contested claim draft requesting carrier proof of reasonable measures, clearly disclaimed as informational and not legal advice.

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

SkyClaim operates against live Telegraph Protocol smart contracts and decentralized node rails. All transactions have been independently verified via RPC:

| Protocol Component | Network / Environment | Identifier / Address | Verification Proof / Explorer Link |
| :--- | :--- | :--- | :--- |
| **Telegraph Diamond Contract** | Base Sepolia (`84532`) | `0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8` | [Basescan Explorer](https://sepolia.basescan.org/address/0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8) |
| **Circle USDC (x402 Gate)** | Base Sepolia (`84532`) | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` | [Basescan Explorer](https://sepolia.basescan.org/token/0x036CbD53842c5426634e7929541eC2318f3dCF7e) |
| **Live Telegraph Node Engine** | HTTP Node Rail | `http://13.237.89.59:7044` | [Healthz Endpoint](http://13.237.89.59:7044/miner-dispatcher/healthz) · [Miners Index](http://13.237.89.59:7044/engine/v1/subnets) |
| **Solana SVM x402 Client** | Solana Devnet | `@x402/svm` + `@solana/kit` | Source: [`lib/solana-x402.ts`](lib/solana-x402.ts) (Native SVM challenge client) |
| **Live On-Chain Settlement (JFK)** | Base Sepolia (`84532`) | `0x84ab1cc501a8b125202e524ca4cae7dff02b7a112b95a9caf7ff3dda517b8145` | [Basescan Tx Link](https://sepolia.basescan.org/tx/0x84ab1cc501a8b125202e524ca4cae7dff02b7a112b95a9caf7ff3dda517b8145) · Block 62041390: $0.01 USDC to Telegraph dispatcher |
| **Live On-Chain Settlement (Today JFK)** | Base Sepolia (`84532`) | `0xae55641f71da3bdb358cf9609462436609e0df067e7ed381cf3ea9cc4a1f9494` | [Basescan Tx Link](https://sepolia.basescan.org/tx/0xae55641f71da3bdb358cf9609462436609e0df067e7ed381cf3ea9cc4a1f9494) · Block 62927069: $0.01 USDC to Telegraph dispatcher |
| **Live On-Chain Settlement (ORD)** | Base Sepolia (`84532`) | `0x1af69d658b1475570501718972e5787f6d9d930b1600705c1aaee8368ccb2e18` | [Basescan Tx Link](https://sepolia.basescan.org/tx/0x1af69d658b1475570501718972e5787f6d9d930b1600705c1aaee8368ccb2e18) · Block 62041618: $0.01 USDC to Telegraph dispatcher |
| **Live On-Chain Settlement (FAA NAS)** | Base Sepolia (`84532`) | `0xe7667435800dd7b8ff7aed2f3246a131e1fe98c95cf22f00bc455c1ebb830002` | [Basescan Tx Link](https://sepolia.basescan.org/tx/0xe7667435800dd7b8ff7aed2f3246a131e1fe98c95cf22f00bc455c1ebb830002) · Block 62040318: $0.01 USDC to Telegraph dispatcher |
| **Protocol Research Probe (x402)** | Base Sepolia (`84532`) | `0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db` | [Basescan Tx Link](https://sepolia.basescan.org/tx/0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db) · Research probe: $0.01 USDC transfer to Telegraph dispatcher, Block 62567078 |
| **Consumer Solana x402 Rail (Live 1)** | Solana Devnet | `5P4mbeGFaggKaFNoz1mbH9XWM9RJ8Yz7exKYg9oTrhi1hKp6VuLdXF3Dk2Eep1UAccyq6UMMx8DX6E84pCWRKyR5` | [Solscan Tx Link](https://solscan.io/tx/5P4mbeGFaggKaFNoz1mbH9XWM9RJ8Yz7exKYg9oTrhi1hKp6VuLdXF3Dk2Eep1UAccyq6UMMx8DX6E84pCWRKyR5?cluster=devnet) · Slot 525713958: $0.01 Devnet USDC to Telegraph receiver |
| **Consumer Solana x402 Rail (Live 2)** | Solana Devnet | `wepS4cfTJaKvpJbC56iHzYjTrHSw53V3u4r2V2TVogYWB4HQ65NZx97Y9Vy1dN834kd937ERMwCRnoY8MTr5BhU` | [Solscan Tx Link](https://solscan.io/tx/wepS4cfTJaKvpJbC56iHzYjTrHSw53V3u4r2V2TVogYWB4HQ65NZx97Y9Vy1dN834kd937ERMwCRnoY8MTr5BhU?cluster=devnet) · Slot 525723553: $0.01 Devnet USDC to Telegraph receiver |
| **Secondary Weather Station Feed** | NOAA / FAA METAR | `aviationweather.gov/api/data/metar` | Ground station METAR feed cross-check against Telegraph telemetry |

---

## 🏛️ Experimental Institutional Sandbox: SolSettle / SISA

> **Status:** Experimental research module aligned with the hackathon's suggested Solana use cases 1 (Pre-Settlement Assurance) and 3 (Machine-to-Machine Intelligence).
> Features a live integration with the open **Global Legal Entity Identifier Foundation (GLEIF) REST API** (`api.gleif.org`) combined with deterministic simulation fixtures evaluating circuit-breaker fail-closed behavior before high-value capital moves.

### Benchmark Presets:
1. **Case S1: Regulated Prime Broker Transfer ($250,000 USDC)**
   - Counterparty: **Galaxy Digital Inc.** · LEI: **`9845001C4070E5N07806`**
   - Registry Audit: Queries the live GLEIF open database (`https://api.gleif.org/api/v1/lei-records/9845001C4070E5N07806`), confirming active registration status: `ISSUED`.
   - Verdict: **`SETTLEMENT_AUTHORIZED`** · Transfer cleared for evaluation.
2. **Case S2 (Simulated Fixture): Sanctioned Entity Intercept ($100,000 Transfer)**
   - Counterparty: Volga Trading FZE (Simulated Watchlist Hit)
   - Verdict: **`FAIL_CLOSED_SANCTIONS`** · Deterministic test fixture demonstrating circuit-breaker behavior when beneficial ownership is flagged. Halts transfer before funds move.
3. **Case S3 (Simulated Fixture): Hypothetical RWA Reserve Discrepancy ($500,000 Redemption)**
   - Counterparty: Hypothetical RWA SPV (Simulated Test Vector)
   - Verdict: **`FAIL_CLOSED_RESERVE_DISCREPANCY`** · Deterministic test fixture demonstrating circuit-breaker behavior when simulated off-chain reserves diverge from on-chain tokens. Fictional test scenario; zero real issuer or bank data.

- **1-Click Test (GLEIF Registry Check):** `npm run purchase:solana` · `npm run test:solana`  
*(Note: For live Solana Devnet x402 flight disruption purchases, use `npm run purchase:consumer-solana`)*

---

## 🗺️ Focused Builder Roadmap

| Phase | Horizon | Focus | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **Shipped & Live** | Dual-Rail Verification Architecture | Core flight shield (Mission 15) on Base Sepolia + SolSettle pre-settlement assurance on Solana. Web UI + Telegram Bot (`@SkyClaimprobot`). 6 deterministic test vectors (`npm test`). Live GLEIF resolution. |
| **Phase 2** | **Q1 2027** | Custom Telegraph Miners & Subnets | **`miner-flight-radar`**: Real-time ADS-B transponder telemetry miner. **`miner-solana-sanctions`**: Sub-minute OFAC/FATF graph entity matching miner. **`evaluator-flight-accuracy`**: Evaluator scoring carrier excuse accuracy. |
| **Phase 3** | **Q2 2027** | B2B Travel Integrations & Smart Contracts | **Corporate Travel API**: Direct Concur / Navan expense webhook integrations. **Automated Escrow Claim Vault**: Smart contract paying instant compensation advances upon Telegraph disruption consensus. |

---

## 📖 Technical Documentation

- **Walkthrough Tutorial:** [`TUTORIAL.md`](TUTORIAL.md) — Technical walkthrough explaining statutory flight disruption rules, Telegraph intent routing, and x402 gasless EIP-712 challenge-response payment flows on Base Sepolia.
- **Protocol Updates Log:** [`UPDATES.md`](UPDATES.md) — Technical changelog documenting project milestones from initial architecture to live x402 node and Solana integration.
- **Submission Overview:** [`SUBMISSION.md`](SUBMISSION.md) — Official hackathon submission summary and judge scoring matrix.
