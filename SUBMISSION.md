# Telegraph Hackathon Season II · Official Submission Form

## 1. Project Information
- **Project Name:** SkyClaim
- **Core Positioning:** *“SkyClaim checks the airline's most common excuse. When a transatlantic flight is delayed 3+ hours, it verifies weather alerts for the departure airport through Telegraph Protocol, validates operating carrier metal under UK261 and EU261 rules, and generates statutory claim dossiers with cryptographic settlement receipts. Operates across multiple surfaces via Web Dashboard and Telegram Bot (@SkyClaimprobot), with an enterprise pre-settlement compliance assurance engine (SolSettle) for high-value transfers. Gasless settlement on Base Sepolia (`84532`).”*
- **Competition Track:** Track 03: Apps & Agents
- **Target Commercial Mission:** Mission 15: Consumer Automation
- **Repository Link:** `https://github.com/kellycryptos/SkyClaim`
- **GitHub Username Starring Bounties Repo:** `kellycryptos` (starred `telegraphprotocol/bounties`)
- **Live Demo Link:** `https://skyclaimpro.vercel.app` (Local: `http://localhost:3000`)
- **3-Minute Demo Video:** `https://x.com/kellycryptos/status/2127290312879952237`
- **Telegram Bot Access:** `@SkyClaimprobot` · Instant Terminal Simulator: `npm run bot:sim`

---

## 2. Evaluator Test Scenarios

### Part A: Core Consumer Flight Disruption (Track 03 / Mission 15)
- **CASE 1: CLEAN DELAY UNDER UK261 (Hypothetical `BA178` JFK → LHR)**  
  Operating carrier: **British Airways** (UK carrier arriving in the UK). Arrival delay: 3h 42m at destination (flight data: `FIXTURE`). Weather at departure corridor: clear (`FIXTURE`). The airline's weather excuse is not supported by evidence. Statutory regime: **UK261**. Verdict: `ELIGIBLE_FOR_CLAIM` (Eligible compensation: £260 to £520, subject to Article 7(2)(c) 50% discount for 3h–4h arrival delays on flights > 3,500 km. Draft claim template ready).

- **CASE 2: NON-EU OPERATING METAL EXCLUSION (Hypothetical `DL401` JFK → CDG)**  
  Operating carrier: **Delta Air Lines** (non-EU metal ex-USA). Marketing carrier: Air France / Delta codeshare. Arrival delay: 3h 30m at destination (flight data: `FIXTURE`, exceeds the 3-hour statutory threshold). Under EU261 Art. 3(1)(b), flights departing third countries (USA) are only covered if operated by an EU Community carrier. Delta operating metal is excluded regardless of codeshare. Verdict: `INELIGIBLE` ($0 spent, telemetry bypassed).

- **CASE 3: EXTRAORDINARY WEATHER DEFENSE & CONTESTED WORKFLOW (Hypothetical `AF112` ORD → CDG)**  
  Operating carrier: **Air France** (EU carrier arriving in the EU). Arrival delay: 4h 10m at destination (flight data: `FIXTURE`). Severe blizzard alert active at ORD departure hub (`FIXTURE`). Statutory regime: **EU261**. Verdict: `FAIL_CLOSED_WEATHER` with warning badge (`CONTESTED WEATHER DEFENSE`). Statutory baseline: **€600 (Subject to Art. 5(3) defense)**. Equips passenger with a specialized Contested Claim Notice template requesting carrier evidentiary substantiation (informational template, not legal advice).

### Part B: Multi-Surface Telegram Bot Evaluator Flow
- **EVALUATOR ZERO-CONFIG SIMULATOR (`npm run bot:sim`):**  
  Evaluators can verify the complete conversational workflow without configuring Telegram API keys. Interactive terminal simulator allows 1-click execution of BA178, DL401, AF112, statutory rights lookups, and real-time corridor telemetry formatting. Live bot runs at `@SkyClaimprobot`.

### Part C: Enterprise Feature: Pre-Settlement Assurance Sandbox (SolSettle)
- **CASE S1: REGULATED PRIME BROKER SETTLEMENT ($250,000 USDC)**  
  FalconX Custody → Galaxy Institutional Desk. Live GLEIF Open API resolves active LEI registration (`9845001C4070E5N07806`, GALAXY DIGITAL INC., status: `ISSUED`). Verdict: `SETTLEMENT_AUTHORIZED`.
- **CASE S2: INTERCEPTED SANCTIONED BENEFICIAL OWNER ($100,000 OTC Transfer - Simulation Fixture)**  
  Treasury Desk → Volga Trading FZE (Deterministic Simulation Fixture). Demonstrates fail-closed behavior on simulated sanctions watchlist flags. Verdict: `FAIL_CLOSED_SANCTIONS` (Circuit-breaker engaged).
- **CASE S3: SIMULATED RWA RESERVE DISCREPANCY ($500,000 Hypothetical SPV Redemption - Simulation Fixture)**  
  USD-RWA Hypothetical SPV → Institutional Redemption Vault (Deterministic Benchmark Fixture). Detects simulated on-chain token supply ($452.8M) vs simulated custodial bank reserves ($450.4M), highlighting an unverified variance. Verdict: `FAIL_CLOSED_RESERVE_DISCREPANCY`.

---

## 3. Short Commercial Summary (Season II Official 5 Questions)

### Question 1: Who is it for?
Air passengers on long-haul flights who are delayed 3 hours or more and told the cause was weather or air traffic control. Secondary users are claim-help services and travel assistants that need dated evidence for each case.

### Question 2: What does it improve?
Airlines can defend a compensation claim by pointing to weather or air traffic restrictions. Passengers rarely have dated evidence either way, and weather records are hard to get later. SkyClaim captures independent evidence while the delay is happening.

### Question 3: What does it do today?
SkyClaim buys FAA airspace status directly from the `PREFLIGHT (20260828)` Telegraph miner for $0.01 testnet USDC (keeping `/engine/v1/ask` as a fallback), cross-checks it on the web app against a station METAR from aviationweather.gov, and shows both with the receipt (the Telegram bot `@SkyClaimprobot` outputs **Telegraph Protocol evidence only**). For flights with a code and delay, it also checks UK261 or EU261 coverage.

SkyClaim targets `PREFLIGHT (20260828)` directly via Telegraph x402 (`/miner-dispatcher/v1/20260828/travel-disruption` for timestamped FAA NAS status, falling back to `/engine/v1/ask`), and both the miner and its exact returned text are shown in each receipt under **Purchased from Telegraph (`[miner name] [id]`)**, paired on the web app with **Station METAR Cross-Check (`aviationweather.gov`)**. During live testing on `/engine/v1/ask`, routed miner `ChainSight (302)` gave three different answers for JFK in one morning (disrupted with heavy rain, unable to determine, then on time). The hard data in SkyClaim is the station METAR plus the Conflict, Abstain, and METAR-Hazard safety rules: any disruption claim conflicting with a clear `VFR >= 5SM` METAR, or any response missing the structured `disrupted` field (`disrupted: null`), fails closed to `INSUFFICIENT_EVIDENCE` (`The miner returned text but no structured disruption field, so SkyClaim does not treat it as a finding.`), and any METAR hazard (>=25kt gusts, precipitation, visibility <5SM, ceiling <3000ft, `PRESFR`, thunderstorm) overrides any miner "on time" claim. Airport-only inputs show the evidence summary without eligibility or compensation ranges. Payments settle over x402 on Base Sepolia and Solana Devnet. Past dates and non-US airports return INSUFFICIENT_EVIDENCE and spend $0. Available as a web app and a Telegraph-only Telegram bot (`@SkyClaimprobot`).

### Question 4: Why would someone adopt it?
A claim can be worth £260 to £520 or more, while the evidence costs one cent. A dated, purchased record at the time of the delay is something a passenger or claim service can attach to a claim. The pay-per-check model also creates recurring demand for the specialist miners it buys from.

### Question 5: How can it be tried?
- **Web App:** https://skyclaimpro.vercel.app
- **Telegram Bot:** https://t.me/SkyClaimprobot (Simulator: `npm run bot:sim`)
- **Code & Run Steps:** https://github.com/kellycryptos/SkyClaim
- **Run Locally:** `npm install && npm test && npm start`
- **Live Base Sepolia Purchase:** `npm run purchase:live`
- **Live Solana Devnet Purchase:** `npm run purchase:consumer-solana`

*Limits:* Testnet only. Live miners return current conditions for US airports only. The delay duration comes from the passenger or a fixture, not a verified source. Not legal advice. No paying users yet. Community feedback logged in [`INDEPENDENT_TESTERS.md`](INDEPENDENT_TESTERS.md).

---

## 4. Protocol Evidence & Transaction Accounting
- **Telegraph Diamond Contract (Base Sepolia):** `0x5a2324aA18613FAD4e44bDF0d6c73Ec1f6D87ff8`
- **Circle USDC x402 Gate:** `0x036CbD53842c5426634e7929541eC2318f3dCF7e`
- **Live Node Engine:** `https://devnode.telegraphprotocol.com`
- **Live On-Chain Settlement (PREFLIGHT · Base Sepolia):** [Basescan Tx 0x77d0b7de...](https://sepolia.basescan.org/tx/0x77d0b7de07500b107370a526f1af9a7945582b9c619b51e428d5c49ea67f3719) · Miner: `PREFLIGHT Infrastructure Signals` (`20260828`) · Direct FAA NAS status ($0.01 USDC)
- **Live On-Chain Settlement (PREFLIGHT · Solana Devnet):** [Solscan Tx 4mhfq77T...](https://solscan.io/tx/4mhfq77T9jMikWV7C66o8MYKATk1Wafv27cMKoCyTJbcGQf3TcbFx46nFgMSkTxP1WKXq4md9oxyMvwR7KmB1A5w?cluster=devnet) · Miner: `PREFLIGHT Infrastructure Signals` (`20260828`) · Direct FAA NAS status ($0.01 USDC)
- **Live On-Chain Settlement 1:** [Basescan Tx 0x84ab1c...](https://sepolia.basescan.org/tx/0x84ab1cc501a8b125202e524ca4cae7dff02b7a112b95a9caf7ff3dda517b8145) · Signal: `0x3599e217...` · Miner: `a1-preflight` (`20260828`) · Intent: `TRAVEL_TRANSIT_LOCK_GENERAL` ($0.01 USDC)
- **Live On-Chain Settlement 2:** [Basescan Tx 0x1af69d...](https://sepolia.basescan.org/tx/0x1af69d658b1475570501718972e5787f6d9d930b1600705c1aaee8368ccb2e18) · Signal: `0xba23f2fd...` · Miner: `a1-preflight` (`20260828`) · Intent: `TRAVEL_TRANSIT_LOCK_GENERAL` ($0.01 USDC)
- **Live On-Chain Settlement 3:** [Basescan Tx 0xe76674...](https://sepolia.basescan.org/tx/0xe7667435800dd7b8ff7aed2f3246a131e1fe98c95cf22f00bc455c1ebb830002) · Signal: `0x0e4caede...` · Miner: `a1-preflight` (`20260828`) · Intent: `TRAVEL_TRANSIT_LOCK_GENERAL` ($0.01 USDC)
- **Earlier Routed Purchases (10x ChainSight 302):** Logged in [`evidence/live-test-log.md`](evidence/live-test-log.md) (marked *miner-reported, unverified* with reliability disclosure).
- **Protocol Verification Probe (Live x402 Settlement):** [Basescan Tx 0xe08fd1...](https://sepolia.basescan.org/tx/0xe08fd142ee4e3ad4a353e074615682c3b5c19c71b5d34a301ba81c9e6064d9db) · Signal: `0xc65b056a...` ($0.01 USDC, Block 62567078) · Protocol research probe validating live gasless EIP-712 challenge execution on Telegraph node rail
- **Live Secondary Cross-Check:** [aviationweather.gov METAR](https://aviationweather.gov/api/data/metar) · Live FAA/NOAA ground station feeds
- **Live Entity Resolution (Enterprise Feature):** [api.gleif.org](https://api.gleif.org) · Live Global Legal Entity Identifier Foundation registry
- **Cost Charged:** $0.01 USDC per verified check on Base Sepolia.

---

## 5. Technical Documentation & Tutorials

1. **Technical Tutorial & Architecture Walkthrough:**
   - Detailed walkthrough: [`TUTORIAL.md`](file:///c:/Users/HP/Downloads/telegraph%20101/TUTORIAL.md)
   - Covers statutory flight compensation rules (UK261 vs EU261), operating carrier metal verification, x402 gasless EIP-712 challenge negotiation on Base Sepolia, and honest data boundaries.

2. **Zero-Config Ease of Adoption:**
   - 1-click zero-barrier reproduction: `npm install && npm test && npm run bot:sim`.
   - Sterile container resilience (runs without `.env` using deterministic labeled fixtures).
   - Financial guardrails ($0.05/call hard cap, $5.00 daily cap) and cost transparency.

---

## 6. Showcase Permissions & Commercial Next Steps
- **Public Sharing Consent:** Yes. Telegraph may share the SkyClaim repository, screenshots, live demo link, and tutorial across official channels (Twitter/X, Discord, Explorer, and Anjoman showcase).
- **Buyer Introductions:** Yes. Open to buyer introductions and commercial pilots with travel management companies, flight booking portals, and corporate travel expense desks.
